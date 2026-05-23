import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Trash2, ShoppingCart, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  PRODUCT_TYPES, COLORS, SIZES, TYPE_LABEL, COLOR_LABEL, COLOR_HEX,
  formatMoney, type ProductType, type ProductColor, type ProductSize,
} from "@/lib/catalog";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "CVT — eShop" },
    { name: "description", content: "Sélectionnez vos polos et t-shirts pour l'évènement." },
  ]}),
  component: OrderPage,
});

type City = { id: string; name: string };
type Stock = { type: ProductType; color: ProductColor; size: ProductSize; quantity: number };
type Price = { type: ProductType; price: number };
type Image = { type: ProductType; color: ProductColor; image_url: string | null };
type CartLine = { type: ProductType; color: ProductColor; size: ProductSize; quantity: number };

function OrderPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [stock, setStock] = useState<Stock[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [images, setImages] = useState<Image[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [cityId, setCityId] = useState<string>("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refresh = async () => {
    const [c, s, p, img] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("city_stock").select("type,color,size,quantity"),
      supabase.from("product_prices").select("type,price"),
      supabase.from("product_images").select("type,color,image_url"),
    ]);
    setCities(c.data ?? []);
    setStock((s.data ?? []) as Stock[]);
    setPrices((p.data ?? []) as Price[]);
    setImages((img.data ?? []) as Image[]);
    setLoaded(true);
  };
  useEffect(() => { refresh(); }, []);

  // Aggregate global stock per (type,color,size)
  const globalStock = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stock) {
      const k = `${s.type}|${s.color}|${s.size}`;
      m.set(k, (m.get(k) ?? 0) + s.quantity);
    }
    return m;
  }, [stock]);

  const priceOf = (t: ProductType) => prices.find((p) => p.type === t)?.price ?? 0;
  const imageOf = (t: ProductType, c: ProductColor) =>
    images.find((i) => i.type === t && i.color === c)?.image_url ?? null;

  // Available combinations grouped by (type,color)
  const cards = useMemo(() => {
    const out: Array<{ type: ProductType; color: ProductColor; sizes: { size: ProductSize; remaining: number }[] }> = [];
    for (const t of PRODUCT_TYPES) {
      for (const c of COLORS) {
        const sizes = SIZES.map((sz) => {
          const remaining = (globalStock.get(`${t}|${c}|${sz}`) ?? 0)
            - cart.filter((l) => l.type === t && l.color === c && l.size === sz).reduce((a, l) => a + l.quantity, 0);
          return { size: sz, remaining };
        });
        if (sizes.some((s) => (globalStock.get(`${t}|${c}|${s.size}`) ?? 0) > 0)) {
          out.push({ type: t, color: c, sizes });
        }
      }
    }
    return out;
  }, [globalStock, cart]);

  const total = cart.reduce((a, l) => a + l.quantity * priceOf(l.type), 0);
  const city = cities.find((c) => c.id === cityId);

  const submit = async () => {
    setSubmitting(true);
    const { error } = await supabase.rpc("place_order", {
      _customer_name: customerName.trim(),
      _city_id: cityId,
      _items: cart,
    });
    setSubmitting(false);
    if (error) {
      console.error("place_order error:", error);
      const msg = error.message?.includes("Stock insuffisant")
        ? "Un article de votre panier n'est plus disponible en stock."
        : error.message?.includes("Nom")
        ? "Veuillez renseigner votre nom."
        : "Commande échouée, veuillez réessayer.";
      toast.error("Commande échouée", { description: msg });
      return;
    }
    toast.success("Commande enregistrée !", { description: "Merci, votre commande a bien été reçue." });
    setCart([]);
    setCustomerName("");
    setConfirmOpen(false);
    refresh();
  };

  const canOrder = customerName.trim().length > 1 && cityId && cart.length > 0;

  return (
    <div>
      {/* Hero */}
      <section className="text-primary-foreground py-12 md:py-16" style={{ background: "var(--gradient-hero)" }}>
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-display font-semibold tracking-tight">Commandez vos tshirts/polos pour la CVT</h1>
          <p className="mt-3 text-primary-foreground/80 max-w-xl">Choisissez vos modèles, indiquez vos coordonnées et validez votre commande en quelques secondes.</p>
        </div>
      </section>

      <div className="container mx-auto px-4 py-10 grid lg:grid-cols-[1fr_360px] gap-8">
        {/* Catalog */}
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name">Nom et prénom</Label>
              <Input id="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Ex: Romain Longondjo" maxLength={120} />
            </div>
            <div>
              <Label>Ville</Label>
              <Select value={cityId} onValueChange={setCityId}>
                <SelectTrigger><SelectValue placeholder={cities.length ? "Choisissez votre ville" : "Aucune ville configurée"} /></SelectTrigger>
                <SelectContent>
                  {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loaded && cards.length === 0 && (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Aucun article en stock pour le moment.</CardContent></Card>
          )}

          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {cards.map(({ type, color, sizes }) => (
              <ProductCard key={`${type}-${color}`} type={type} color={color} sizes={sizes} price={priceOf(type)} image={imageOf(type, color)}
                onAdd={(size, qty) => {
                  setCart((cur) => {
                    const idx = cur.findIndex((l) => l.type === type && l.color === color && l.size === size);
                    if (idx >= 0) {
                      const copy = [...cur]; copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + qty }; return copy;
                    }
                    return [...cur, { type, color, size, quantity: qty }];
                  });
                }}
              />
            ))}
          </div>
        </div>

        {/* Cart */}
        <aside className="lg:sticky lg:top-20 h-fit">
          <Card className="shadow-[var(--shadow-card)]">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-semibold flex items-center gap-2"><ShoppingCart className="h-5 w-5 text-accent" /> Votre panier</h2>
                <Badge variant="secondary">{cart.reduce((a, l) => a + l.quantity, 0)} art.</Badge>
              </div>
              {cart.length === 0 && <p className="text-sm text-muted-foreground">Ajoutez des articles depuis le catalogue.</p>}
              <ul className="space-y-3">
                {cart.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-sm border-b border-border pb-2">
                    <div>
                      <div className="font-medium">{TYPE_LABEL[l.type]} {COLOR_LABEL[l.color]}</div>
                      <div className="text-muted-foreground">Taille {l.size} × {l.quantity}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>{formatMoney(l.quantity * priceOf(l.type))}</span>
                      <button onClick={() => setCart((c) => c.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {cart.length > 0 && (
                <div className="mt-4 pt-3 border-t border-border">
                  <div className="flex items-center justify-between font-semibold">
                    <span>Total</span><span>{formatMoney(total)}</span>
                  </div>
                </div>
              )}
              <Button className="w-full mt-5" disabled={!canOrder} onClick={() => setConfirmOpen(true)}>
                Passer commande
              </Button>
              {!canOrder && <p className="text-xs text-muted-foreground mt-2 text-center">Renseignez nom, ville et au moins un article.</p>}
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer votre commande</DialogTitle>
            <DialogDescription>Vérifiez les détails avant de valider.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div><span className="text-muted-foreground">Client :</span> <strong>{customerName}</strong></div>
            <div><span className="text-muted-foreground">Ville :</span> <strong>{city?.name}</strong></div>
            <ul className="border border-border rounded-md divide-y divide-border">
              {cart.map((l, i) => (
                <li key={i} className="px-3 py-2 flex justify-between">
                  <span>{TYPE_LABEL[l.type]} {COLOR_LABEL[l.color]} · {l.size} × {l.quantity}</span>
                  <span>{formatMoney(l.quantity * priceOf(l.type))}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between font-semibold pt-2"><span>Total</span><span>{formatMoney(total)}</span></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>Modifier</Button>
            <Button onClick={submit} disabled={submitting}>{submitting ? "Envoi…" : "Confirmer la commande"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductCard({ type, color, sizes, price, image, onAdd }: {
  type: ProductType; color: ProductColor;
  sizes: { size: ProductSize; remaining: number }[];
  price: number; image: string | null;
  onAdd: (size: ProductSize, qty: number) => void;
}) {
  const [size, setSize] = useState<ProductSize | "">("");
  const [qty, setQty] = useState(1);
  const available = sizes.filter((s) => s.remaining > 0);
  const max = sizes.find((s) => s.size === size)?.remaining ?? 0;

  return (
    <Card className="overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-elegant)] transition">
      <div className="aspect-square relative" style={{ background: color === "white" ? "#f3f4f6" : COLOR_HEX[color] + "22" }}>
        {image ? (
          <img src={image} alt={`${TYPE_LABEL[type]} ${COLOR_LABEL[color]}`} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-28 w-28 rounded-full border-4 border-foreground/10" style={{ background: COLOR_HEX[color] }} />
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="inline-block h-4 w-4 rounded-full ring-2 ring-white shadow" style={{ background: COLOR_HEX[color] }} />
          <Badge className="bg-background/90 text-foreground">{COLOR_LABEL[color]}</Badge>
        </div>
      </div>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold">{TYPE_LABEL[type]}</h3>
          <span className="text-sm font-medium text-accent">{formatMoney(price)}</span>
        </div>
        <div className="grid grid-cols-[1fr_80px_auto] gap-2">
          <Select value={size} onValueChange={(v) => { setSize(v as ProductSize); setQty(1); }}>
            <SelectTrigger><SelectValue placeholder="Taille" /></SelectTrigger>
            <SelectContent>
              {available.map((s) => <SelectItem key={s.size} value={s.size}>{s.size} ({s.remaining})</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="number" min={1} max={max || 1} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(max, parseInt(e.target.value) || 1)))} disabled={!size} />
          <Button size="sm" disabled={!size || qty < 1 || qty > max} onClick={() => { onAdd(size as ProductSize, qty); setQty(1); }}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
