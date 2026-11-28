import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { CheckCircle2, Clock, FileDown, Loader2, MapPin, MapPinOff, PackageCheck, Truck, Wallet, XCircle } from "lucide-react";
import * as XLSX from "xlsx";
import {
  AMAD_PRODUCT_LABEL, COLOR_LABEL, formatMoney, ORDER_STATUS_LABEL, TYPE_LABEL,
  isAmadProductType, type AmadProductType,
} from "@/lib/catalog";

type City = { id: string; name: string };
type AmadOrder = { id: string; customer_name: string; city_id: string; status: string; total: number; created_at: string; is_preorder: boolean };
type AmadItem = { id: string; order_id: string; product_type: string; color: string; size: string; quantity: number; unit_price: number; stock_sources: Record<string, number> };
type StockRow = { city_id: string; product_type: string; color: string; size: string; quantity: number };
type LegacyOrder = { id: string; customer_name: string; city_id: string; status: string; total: number; created_at: string; is_preorder: boolean };
type LegacyItem = { id: string; order_id: string; type: string; color: string; size: string; quantity: number };
type OrderAction = "paid" | "delivered" | "cancel" | "confirm";

export function AmadDashboardPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [cities, setCities] = useState<City[]>([]);
  const [orders, setOrders] = useState<AmadOrder[]>([]);
  const [items, setItems] = useState<AmadItem[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [legacyOrders, setLegacyOrders] = useState<LegacyOrder[]>([]);
  const [legacyItems, setLegacyItems] = useState<LegacyItem[]>([]);
  const [filterCity, setFilterCity] = useState("all");
  const [filterKind, setFilterKind] = useState<"all" | "orders" | "preorders">("all");
  const [view, setView] = useState<"amad" | "history">("amad");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);

  const isSupervisor = roles.includes("supervisor") || roles.includes("admin");
  const isVendor = roles.includes("vendor");

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const refresh = async () => {
    setFetching(true);
    const [cityResult, orderResult, itemResult, stockResult, oldOrderResult, oldItemResult] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("amad_orders").select("*").order("created_at", { ascending: false }),
      supabase.from("amad_order_items").select("*"),
      supabase.from("amad_city_stock").select("city_id,product_type,color,size,quantity"),
      supabase.from("orders").select("id,customer_name,city_id,status,total,created_at,is_preorder").order("created_at", { ascending: false }),
      supabase.from("order_items").select("id,order_id,type,color,size,quantity"),
    ]);
    const failed = [cityResult.error, orderResult.error, itemResult.error, stockResult.error].find(Boolean);
    if (failed) toast.error("Impossible de charger le tableau de bord.");
    setCities(cityResult.data ?? []);
    setOrders((orderResult.data ?? []) as AmadOrder[]);
    setItems((itemResult.data ?? []) as AmadItem[]);
    setStock((stockResult.data ?? []) as StockRow[]);
    setLegacyOrders((oldOrderResult.data ?? []) as LegacyOrder[]);
    setLegacyItems((oldItemResult.data ?? []) as LegacyItem[]);
    setFetching(false);
  };

  useEffect(() => { if (user) void refresh(); }, [user]);

  const visibleOrders = useMemo(() => {
    let rows = orders;
    if (filterCity !== "all") rows = rows.filter((order) => order.city_id === filterCity);
    if (filterKind === "orders") rows = rows.filter((order) => !order.is_preorder);
    if (filterKind === "preorders") rows = rows.filter((order) => order.is_preorder);
    return rows;
  }, [orders, filterCity, filterKind]);

  const finance = useMemo(() => {
    const active = visibleOrders.filter((order) => order.status !== "cancelled");
    return {
      potential: active.reduce((sum, order) => sum + Number(order.total), 0),
      collected: active.filter((order) => order.status === "paid" || order.status === "delivered").reduce((sum, order) => sum + Number(order.total), 0),
      count: active.length,
    };
  }, [visibleOrders]);

  const cityName = (id: string) => cities.find((city) => city.id === id)?.name ?? "—";
  const itemsFor = (orderId: string) => items.filter((item) => item.order_id === orderId);
  const legacyItemsFor = (orderId: string) => legacyItems.filter((item) => item.order_id === orderId);
  const productLabel = (type: string) => isAmadProductType(type) ? AMAD_PRODUCT_LABEL[type] : type;
  const itemLabel = (item: AmadItem) => `${productLabel(item.product_type)}${item.product_type === "pin" ? "" : ` · ${item.color}`} · ${item.size} × ${item.quantity}`;

  const isLocal = (order: AmadOrder) => {
    const orderItems = itemsFor(order.id);
    return orderItems.every((item) => {
      const sourceKeys = Object.keys(item.stock_sources ?? {});
      return sourceKeys.length === 1 && sourceKeys[0] === order.city_id;
    });
  };

  const preorderAvailability = (order: AmadOrder) => {
    let localAvailable = true;
    let globalAvailable = true;
    for (const item of itemsFor(order.id)) {
      const localQuantity = stock.filter((row) => row.city_id === order.city_id && row.product_type === item.product_type && row.color === item.color && row.size === item.size).reduce((sum, row) => sum + row.quantity, 0);
      const globalQuantity = stock.filter((row) => row.product_type === item.product_type && row.color === item.color && row.size === item.size).reduce((sum, row) => sum + row.quantity, 0);
      if (localQuantity < item.quantity) localAvailable = false;
      if (globalQuantity < item.quantity) globalAvailable = false;
    }
    return { localAvailable, globalAvailable };
  };

  const act = async (id: string, action: OrderAction) => {
    setBusyId(id);
    const result = action === "paid" ? await supabase.rpc("amad_mark_paid", { _order_id: id })
      : action === "delivered" ? await supabase.rpc("amad_mark_delivered", { _order_id: id })
        : action === "confirm" ? await supabase.rpc("amad_confirm_preorder", { _order_id: id })
          : await supabase.rpc("amad_cancel_order", { _order_id: id });
    setBusyId(null);
    if (result.error) {
      const description = result.error.message.includes("Stock insuffisant") ? "Le stock global ne suffit pas pour confirmer cette pré-commande." : result.error.message;
      toast.error("Action impossible", { description });
      return;
    }
    toast.success("Commande mise à jour");
    await refresh();
  };

  const exportXlsx = () => {
    const orderRows = visibleOrders.map((order) => ({
      Date: new Date(order.created_at).toLocaleString("fr-FR"), Client: order.customer_name, Ville: cityName(order.city_id),
      Type: order.is_preorder ? "Pré-commande" : "Commande", Statut: ORDER_STATUS_LABEL[order.status] ?? order.status, Total: Number(order.total),
    }));
    const detailRows = visibleOrders.flatMap((order) => itemsFor(order.id).map((item) => ({
      Date: new Date(order.created_at).toLocaleString("fr-FR"), Client: order.customer_name, Ville: cityName(order.city_id),
      Type: order.is_preorder ? "Pré-commande" : "Commande", Statut: ORDER_STATUS_LABEL[order.status] ?? order.status,
      Article: productLabel(item.product_type), Couleur: item.product_type === "pin" ? "Unique" : item.color,
      Taille: item.size, Quantité: item.quantity, "Prix unitaire": Number(item.unit_price), "Total ligne": Number(item.unit_price) * item.quantity,
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(orderRows), "Commandes AMAD");
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(detailRows), "Détails articles");
    const cityPart = filterCity === "all" ? "toutes-villes" : cityName(filterCity).toLowerCase().replace(/\s+/g, "-");
    const kindPart = filterKind === "all" ? "tout" : filterKind;
    XLSX.writeFile(workbook, `amad-commandes-${kindPart}-${cityPart}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (loading || !user) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground"><Loader2 className="mr-2 inline animate-spin" />Chargement…</div>;
  if (!isVendor && !isSupervisor) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Aucun rôle attribué. Contactez l’administrateur.</div>;

  return (
    <div className="container mx-auto space-y-7 px-4 py-8 md:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Espace staff AMAD</p>
          <h1 className="font-display text-4xl font-semibold">Commandes</h1>
          <p className="text-sm text-muted-foreground">{isSupervisor ? "Vue superviseur — toutes les villes" : "Vue vendeur — vos villes assignées"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={view === "amad" ? "default" : "outline"} onClick={() => setView("amad")}>AMAD <Badge variant="secondary" className="ml-2">{orders.length}</Badge></Button>
          <Button variant={view === "history" ? "default" : "outline"} onClick={() => setView("history")}>Historique CVT <Badge variant="secondary" className="ml-2">{legacyOrders.length}</Badge></Button>
        </div>
      </header>

      {view === "amad" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Select value={filterKind} onValueChange={(value) => setFilterKind(value as typeof filterKind)}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Commandes et pré-commandes</SelectItem>
                  <SelectItem value="orders">Commandes</SelectItem>
                  <SelectItem value="preorders">Pré-commandes</SelectItem>
                </SelectContent>
              </Select>
              {isSupervisor && <Select value={filterCity} onValueChange={setFilterCity}>
                <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Toutes les villes</SelectItem>{cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}</SelectContent>
              </Select>}
            </div>
            <Button variant="outline" size="sm" onClick={exportXlsx} disabled={visibleOrders.length === 0}><FileDown className="mr-1 h-4 w-4" />Exporter XLSX</Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Commandes actives" value={String(finance.count)} icon={<Wallet className="h-5 w-5" />} />
            <StatCard label="Montant potentiel" value={formatMoney(finance.potential)} icon={<Wallet className="h-5 w-5" />} accent />
            <StatCard label="Montant encaissé" value={formatMoney(finance.collected)} icon={<CheckCircle2 className="h-5 w-5" />} />
          </div>

          <Card>
            <CardHeader><CardTitle className="font-display">Commandes et pré-commandes AMAD</CardTitle></CardHeader>
            <CardContent>
              {fetching ? <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p> : visibleOrders.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Aucune commande pour ce filtre.</p> : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Client</TableHead><TableHead>Ville</TableHead><TableHead>Type</TableHead><TableHead>Articles</TableHead><TableHead>Total</TableHead><TableHead>Statut</TableHead><TableHead>Stock</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>{visibleOrders.map((order) => {
                      const orderItems = itemsFor(order.id);
                      const availability = order.is_preorder ? preorderAvailability(order) : null;
                      return <TableRow key={order.id} className={order.is_preorder ? "bg-warning/5" : ""}>
                        <TableCell className="whitespace-nowrap text-xs">{new Date(order.created_at).toLocaleString("fr-FR")}</TableCell>
                        <TableCell className="font-medium">{order.customer_name}</TableCell>
                        <TableCell>{cityName(order.city_id)}</TableCell>
                        <TableCell>{order.is_preorder ? <Badge variant="outline" className="gap-1 border-warning text-warning"><Clock className="h-3 w-3" />Pré-commande</Badge> : <Badge variant="secondary">Commande</Badge>}</TableCell>
                        <TableCell><ul className="space-y-1 text-xs">{orderItems.map((item) => <li key={item.id}>{itemLabel(item)}</li>)}</ul></TableCell>
                        <TableCell className="whitespace-nowrap font-medium">{formatMoney(Number(order.total))}</TableCell>
                        <TableCell><StatusBadge status={order.status} isPreorder={order.is_preorder} /></TableCell>
                        <TableCell>{order.is_preorder ? availability?.localAvailable ? <Badge className="gap-1"><MapPin className="h-3 w-3" />Local</Badge> : availability?.globalAvailable ? <Badge variant="outline" className="gap-1 border-warning text-warning"><MapPinOff className="h-3 w-3" />Autre ville</Badge> : <Badge variant="outline" className="gap-1 border-destructive text-destructive"><Clock className="h-3 w-3" />En attente</Badge> : isLocal(order) ? <Badge className="gap-1"><MapPin className="h-3 w-3" />Local</Badge> : <Badge variant="outline" className="gap-1 border-warning text-warning"><MapPinOff className="h-3 w-3" />Autre ville</Badge>}</TableCell>
                        <TableCell className="text-right"><div className="flex flex-wrap justify-end gap-1">
                          {order.is_preorder && order.status === "pending" && <>
                            <Button size="sm" disabled={busyId === order.id || !availability?.globalAvailable} onClick={() => void act(order.id, "confirm")} title={availability?.globalAvailable ? "Valider la pré-commande" : "Stock insuffisant"}><PackageCheck className="mr-1 h-4 w-4" />Valider</Button>
                            <Button size="sm" variant="ghost" disabled={busyId === order.id} onClick={() => void act(order.id, "cancel")}><XCircle className="mr-1 h-4 w-4" />Annuler</Button>
                          </>}
                          {!order.is_preorder && order.status === "pending" && <>
                            <Button size="sm" variant="outline" disabled={busyId === order.id} onClick={() => void act(order.id, "paid")}><CheckCircle2 className="mr-1 h-4 w-4" />Payée</Button>
                            <Button size="sm" variant="ghost" disabled={busyId === order.id} onClick={() => void act(order.id, "cancel")}><XCircle className="mr-1 h-4 w-4" />Annuler</Button>
                          </>}
                          {order.status === "paid" && <Button size="sm" disabled={busyId === order.id} onClick={() => void act(order.id, "delivered")}><Truck className="mr-1 h-4 w-4" />Livrée</Button>}
                        </div></TableCell>
                      </TableRow>;
                    })}</TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader><CardTitle className="font-display">Anciennes commandes CVT</CardTitle><p className="text-sm text-muted-foreground">Historique conservé en lecture seule, sans modifier les commandes AMAD.</p></CardHeader>
          <CardContent>
            {legacyOrders.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Aucune ancienne commande visible.</p> : <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Client</TableHead><TableHead>Ville</TableHead><TableHead>Articles</TableHead><TableHead>Total</TableHead><TableHead>Statut</TableHead></TableRow></TableHeader>
                <TableBody>{legacyOrders.map((order) => <TableRow key={order.id}>
                  <TableCell className="whitespace-nowrap text-xs">{new Date(order.created_at).toLocaleString("fr-FR")}</TableCell>
                  <TableCell className="font-medium">{order.customer_name}</TableCell>
                  <TableCell>{cityName(order.city_id)}</TableCell>
                  <TableCell><ul className="space-y-1 text-xs">{legacyItemsFor(order.id).map((item) => <li key={item.id}>{TYPE_LABEL[item.type as keyof typeof TYPE_LABEL] ?? item.type} {COLOR_LABEL[item.color as keyof typeof COLOR_LABEL] ?? item.color} · {item.size} × {item.quantity}</li>)}</ul></TableCell>
                  <TableCell>{formatMoney(Number(order.total))}</TableCell>
                  <TableCell><StatusBadge status={order.status} isPreorder={order.is_preorder} /></TableCell>
                </TableRow>)}</TableBody>
              </Table>
            </div>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, accent }: { label: string; value: string; icon: React.ReactNode; accent?: boolean }) {
  return <Card className={accent ? "border-accent/50" : ""}><CardContent className="flex items-center justify-between p-5"><div><p className="text-xs uppercase tracking-[0.08em] text-muted-foreground">{label}</p><p className="mt-1 font-display text-2xl font-semibold">{value}</p></div><div className={accent ? "text-accent" : "text-muted-foreground"}>{icon}</div></CardContent></Card>;
}

function StatusBadge({ status, isPreorder }: { status: string; isPreorder?: boolean }) {
  const variant = status === "cancelled" ? "destructive" : status === "paid" || status === "delivered" ? "secondary" : "outline";
  const label = isPreorder && status === "pending" ? "À valider" : ORDER_STATUS_LABEL[status] ?? status;
  return <Badge variant={variant}>{label}</Badge>;
}