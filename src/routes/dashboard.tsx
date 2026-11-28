import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AmadDashboardPage } from "@/components/amad/DashboardPage";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { formatMoney, TYPE_LABEL, COLOR_LABEL, ORDER_STATUS_LABEL } from "@/lib/catalog";
import { CheckCircle2, Truck, XCircle, MapPin, MapPinOff, Wallet, Loader2, Clock, PackageCheck, FileDown } from "lucide-react";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [
    { title: "Commandes AMAD — Espace vendeur" },
    { name: "description", content: "Suivez les commandes et pré-commandes AMAD, leur stock, leur paiement et leur livraison." },
    { property: "og:title", content: "Commandes AMAD — Espace vendeur" },
    { property: "og:description", content: "Suivez les commandes et pré-commandes AMAD, leur stock, leur paiement et leur livraison." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AmadDashboardPage,
});

type City = { id: string; name: string };
type OrderRow = {
  id: string; customer_name: string; city_id: string; status: string; total: number; created_at: string;
  is_preorder: boolean;
};
type ItemRow = {
  id: string; order_id: string; type: string; color: string; size: string; quantity: number; unit_price: number;
  stock_sources: Record<string, number>;
};
type StockRow = { city_id: string; type: string; color: string; size: string; quantity: number };


function DashboardPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const [cities, setCities] = useState<City[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [filterCity, setFilterCity] = useState<string>("all");
  const [filterKind, setFilterKind] = useState<"all" | "orders" | "preorders">("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [fetching, setFetching] = useState(true);

  const isSuper = roles.includes("supervisor") || roles.includes("admin");
  const isVendor = roles.includes("vendor");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const refresh = async () => {
    setFetching(true);
    const [c, o, i, s] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("order_items").select("*"),
      supabase.from("city_stock").select("city_id,type,color,size,quantity"),
    ]);
    setCities(c.data ?? []);
    setOrders((o.data ?? []) as OrderRow[]);
    setItems((i.data ?? []) as ItemRow[]);
    setStock((s.data ?? []) as StockRow[]);
    setFetching(false);
  };
  useEffect(() => { if (user) refresh(); }, [user]);

  const visibleOrders = useMemo(() => {
    let list = orders;
    if (filterCity !== "all") list = list.filter((o) => o.city_id === filterCity);
    if (filterKind === "orders") list = list.filter((o) => !o.is_preorder);
    if (filterKind === "preorders") list = list.filter((o) => o.is_preorder);
    return list;
  }, [orders, filterCity, filterKind]);


  const finance = useMemo(() => {
    const list = visibleOrders;
    const potential = list.filter((o) => o.status !== "cancelled").reduce((a, o) => a + Number(o.total), 0);
    const real = list.filter((o) => o.status === "paid" || o.status === "delivered").reduce((a, o) => a + Number(o.total), 0);
    return { potential, real, count: list.filter((o) => o.status !== "cancelled").length };
  }, [visibleOrders]);

  const cityName = (id: string) => cities.find((c) => c.id === id)?.name ?? "—";

  // Local = stock came only from this city. N/A for unconfirmed preorders.
  const isLocal = (order: OrderRow) => {
    const orderItems = items.filter((it) => it.order_id === order.id);
    if (orderItems.length === 0) return true;
    return orderItems.every((it) => {
      const onlyKey = Object.keys(it.stock_sources ?? {});
      return onlyKey.length === 1 && onlyKey[0] === order.city_id;
    });
  };

  // For a preorder: can it be fulfilled now? compute coverage from current stock.
  const preorderAvailability = (order: OrderRow) => {
    const orderItems = items.filter((it) => it.order_id === order.id);
    let localOk = true; let globalOk = true;
    for (const it of orderItems) {
      const local = stock.filter((s) => s.city_id === order.city_id && s.type === it.type && s.color === it.color && s.size === it.size)
        .reduce((a, s) => a + s.quantity, 0);
      const global = stock.filter((s) => s.type === it.type && s.color === it.color && s.size === it.size)
        .reduce((a, s) => a + s.quantity, 0);
      if (local < it.quantity) localOk = false;
      if (global < it.quantity) globalOk = false;
    }
    return { localOk, globalOk };
  };

  const act = async (id: string, action: "paid" | "delivered" | "cancel" | "confirm") => {
    setBusyId(id);
    const rpc = action === "paid" ? "mark_paid"
      : action === "delivered" ? "mark_delivered"
      : action === "confirm" ? "confirm_preorder"
      : "cancel_order";
    const { error } = await supabase.rpc(rpc as any, { _order_id: id });
    setBusyId(null);
    if (error) {
      const msg = error.message?.includes("Stock insuffisant")
        ? "Stock global insuffisant pour valider cette pré-commande."
        : error.message;
      toast.error("Action impossible", { description: msg });
    } else { toast.success("Commande mise à jour"); refresh(); }
  };

  const exportXlsx = () => {
    const ordersSheet = visibleOrders.map((o) => ({
      Date: new Date(o.created_at).toLocaleString("fr-FR"),
      Client: o.customer_name,
      Ville: cityName(o.city_id),
      Type: o.is_preorder ? "Pré-commande" : "Commande",
      Statut: ORDER_STATUS_LABEL[o.status] ?? o.status,
      Total: Number(o.total),
    }));
    const itemsSheet = visibleOrders.flatMap((o) =>
      items.filter((i) => i.order_id === o.id).map((i) => ({
        Date: new Date(o.created_at).toLocaleString("fr-FR"),
        Client: o.customer_name,
        Ville: cityName(o.city_id),
        Type: o.is_preorder ? "Pré-commande" : "Commande",
        Statut: ORDER_STATUS_LABEL[o.status] ?? o.status,
        Article: TYPE_LABEL[i.type as keyof typeof TYPE_LABEL] ?? i.type,
        Couleur: COLOR_LABEL[i.color as keyof typeof COLOR_LABEL] ?? i.color,
        Taille: i.size,
        Quantité: i.quantity,
        "Prix unitaire": Number(i.unit_price),
        "Total ligne": Number(i.unit_price) * i.quantity,
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ordersSheet), "Commandes");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemsSheet), "Détails articles");
    const cityPart = filterCity === "all" ? "toutes-villes" : cityName(filterCity).toLowerCase().replace(/\s+/g, "-");
    const kindPart = filterKind === "all" ? "tout" : filterKind;
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `commandes-${kindPart}-${cityPart}-${date}.xlsx`);
  };


  if (loading || !user) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground"><Loader2 className="inline animate-spin mr-2" />Chargement…</div>;
  if (!isVendor && !isSuper) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Aucun rôle attribué. Contactez l'administrateur.</div>;

  return (
    <div className="container mx-auto px-4 py-10 space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-semibold">Tableau de bord</h1>
          <p className="text-sm text-muted-foreground">{isSuper ? "Vue superviseur — toutes les villes" : "Vue vendeur — vos villes assignées"}</p>
        </div>
        {(isSuper || isVendor) && (
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={filterKind} onValueChange={(v) => setFilterKind(v as any)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tout afficher</SelectItem>
                <SelectItem value="orders">Commandes</SelectItem>
                <SelectItem value="preorders">Pré-commandes</SelectItem>
              </SelectContent>
            </Select>
            {isSuper && (
              <Select value={filterCity} onValueChange={setFilterCity}>
                <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les villes</SelectItem>
                  {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button variant="outline" size="sm" onClick={exportXlsx} disabled={visibleOrders.length === 0}>
              <FileDown className="h-4 w-4 mr-1" />Exporter XLSX
            </Button>
          </div>
        )}

      </header>

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard label="Commandes actives" value={String(finance.count)} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Montant potentiel" value={formatMoney(finance.potential)} icon={<Wallet className="h-5 w-5" />} accent />
        <StatCard label="Montant réel encaissé" value={formatMoney(finance.real)} icon={<Wallet className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader><CardTitle className="font-display">Commandes</CardTitle></CardHeader>
        <CardContent>
          {fetching ? <p className="text-sm text-muted-foreground">Chargement…</p> : visibleOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Aucune commande.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Ville</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Articles</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleOrders.map((o) => {
                    const its = items.filter((i) => i.order_id === o.id);
                    const local = isLocal(o);
                    const avail = o.is_preorder ? preorderAvailability(o) : null;
                    return (
                      <TableRow key={o.id} className={o.is_preorder ? "bg-warning/5" : ""}>
                        <TableCell className="text-xs whitespace-nowrap">{new Date(o.created_at).toLocaleString("fr-FR")}</TableCell>
                        <TableCell className="font-medium">{o.customer_name}</TableCell>
                        <TableCell>{cityName(o.city_id)}</TableCell>
                        <TableCell>
                          {o.is_preorder ? (
                            <Badge variant="outline" className="gap-1 border-warning text-warning"><Clock className="h-3 w-3" />Pré-commande</Badge>
                          ) : (
                            <Badge variant="secondary">Commande</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <ul className="text-xs space-y-0.5">
                            {its.map((i) => <li key={i.id}>{TYPE_LABEL[i.type as keyof typeof TYPE_LABEL]} {COLOR_LABEL[i.color as keyof typeof COLOR_LABEL]} · {i.size} × {i.quantity}</li>)}
                          </ul>
                        </TableCell>
                        <TableCell className="font-medium">{formatMoney(Number(o.total))}</TableCell>
                        <TableCell><StatusBadge status={o.status} isPreorder={o.is_preorder} /></TableCell>
                        <TableCell>
                          {o.is_preorder ? (
                            avail!.localOk ? (
                              <Badge className="bg-success text-success-foreground gap-1"><MapPin className="h-3 w-3" />Dispo local</Badge>
                            ) : avail!.globalOk ? (
                              <Badge variant="outline" className="gap-1 border-warning text-warning"><MapPinOff className="h-3 w-3" />Dispo autre ville</Badge>
                            ) : (
                              <Badge variant="outline" className="gap-1 border-destructive text-destructive"><Clock className="h-3 w-3" />En attente stock</Badge>
                            )
                          ) : local ? (
                            <Badge className="bg-success text-success-foreground gap-1"><MapPin className="h-3 w-3" />Local</Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 border-warning text-warning"><MapPinOff className="h-3 w-3" />Autre ville</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1 flex-wrap">
                            {o.is_preorder && o.status === "pending" && (
                              <>
                                <Button size="sm" disabled={busyId === o.id || !avail!.globalOk}
                                  onClick={() => act(o.id, "confirm")}
                                  title={avail!.globalOk ? "Valider la pré-commande" : "Stock insuffisant"}>
                                  <PackageCheck className="h-4 w-4 mr-1" />Valider
                                </Button>
                                <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => act(o.id, "cancel")}><XCircle className="h-4 w-4 mr-1" />Annuler</Button>
                              </>
                            )}
                            {!o.is_preorder && o.status === "pending" && (
                              <>
                                <Button size="sm" variant="outline" disabled={busyId === o.id} onClick={() => act(o.id, "paid")}><CheckCircle2 className="h-4 w-4 mr-1" />Payée</Button>
                                <Button size="sm" variant="ghost" disabled={busyId === o.id} onClick={() => act(o.id, "cancel")}><XCircle className="h-4 w-4 mr-1" />Annuler</Button>
                              </>
                            )}
                            {o.status === "paid" && (
                              <Button size="sm" disabled={busyId === o.id} onClick={() => act(o.id, "delivered")}><Truck className="h-4 w-4 mr-1" />Livrée</Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, icon, accent }: { label: string; value: string; icon: React.ReactNode; accent?: boolean }) {
  return (
    <Card className={accent ? "border-accent/50" : ""}>
      <CardContent className="p-5 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="text-2xl font-display font-semibold mt-1">{value}</p>
        </div>
        <div className={accent ? "text-accent" : "text-muted-foreground"}>{icon}</div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status, isPreorder }: { status: string; isPreorder?: boolean }) {
  const map: Record<string, string> = {
    pending: "bg-warning/20 text-warning border border-warning/30",
    paid: "bg-accent/20 text-accent border border-accent/30",
    delivered: "bg-success/20 text-success border border-success/30",
    cancelled: "bg-destructive/15 text-destructive border border-destructive/30",
  };
  const label = isPreorder && status === "pending" ? "À valider" : (ORDER_STATUS_LABEL[status] ?? status);
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${map[status] ?? ""}`}>{label}</span>;
}

