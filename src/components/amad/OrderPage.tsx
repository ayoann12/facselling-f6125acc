import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Clock, Package, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AMAD_LOGO_URL, AMAD_PRODUCT_LABEL, amadSizesForType, formatMoney, type AmadProductType } from "@/lib/catalog";

type City = { id: string; name: string };
type Variant = { id: string; product_type: AmadProductType; color: string; image_url: string | null };
type StockRow = { product_type: AmadProductType; color: string; size: string; quantity: number };
type PriceRow = { product_type: AmadProductType; price: number };
type SizeAvailability = { size: string; remaining: number; stocked: boolean };
type CartLine = { product_type: AmadProductType; color: string; size: string; quantity: number; preorder: boolean };

export function AmadOrderPage() {
  const [cities, setCities] = useState<City[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [preordersEnabled, setPreordersEnabled] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [cityId, setCityId] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const refresh = async () => {
    const [cityResult, variantResult, stockResult, priceResult, preorderSetting] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("amad_product_variants").select("id,product_type,color,image_url").eq("is_active", true).order("product_type").order("color"),
      supabase.from("amad_city_stock").select("product_type,color,size,quantity"),
      supabase.from("amad_product_prices").select("product_type,price"),
      supabase.from("amad_settings").select("is_enabled").eq("setting_key", "preorders_enabled").maybeSingle(),
    ]);
    const failure = cityResult.error ?? variantResult.error ?? stockResult.error ?? priceResult.error;
    if (failure) {
      toast.error("Catalogue indisponible", { description: "Impossible de charger les articles pour le moment." });
    }
    setCities(cityResult.data ?? []);
    setVariants((variantResult.data ?? []) as Variant[]);
    setStock((stockResult.data ?? []) as StockRow[]);
    setPrices((priceResult.data ?? []) as PriceRow[]);
    if (preorderSetting.error) {
      setPreordersEnabled(false);
      toast.error("Précommandes indisponibles", { description: "Impossible de vérifier le réglage des précommandes." });
    } else if (!preorderSetting.data) {
      setPreordersEnabled(false);
      toast.error("Précommandes indisponibles", { description: "Le réglage des précommandes est introuvable." });
    } else {
      setPreordersEnabled(preorderSetting.data.is_enabled);
    }
    setLoaded(true);
  };

  useEffect(() => { void refresh(); }, []);

  const globalStock = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stock) {
      const key = `${row.product_type}|${row.color}|${row.size}`;
      map.set(key, (map.get(key) ?? 0) + row.quantity);
    }
    return map;
  }, [stock]);

  const cards = useMemo(() => variants.map((variant) => {
    const sizes = amadSizesForType(variant.product_type).map((size) => {
      const key = `${variant.product_type}|${variant.color}|${size}`;
      const total = globalStock.get(key) ?? 0;
      const alreadyInCart = cart
        .filter((line) => !line.preorder && line.product_type === variant.product_type && line.color === variant.color && line.size === size)
        .reduce((sum, line) => sum + line.quantity, 0);
      return { size, remaining: Math.max(0, total - alreadyInCart), stocked: total > 0 };
    });
    return { variant, sizes, hasStock: sizes.some((size) => size.stocked) };
  }), [variants, globalStock, cart]);

  const priceOf = (type: AmadProductType) => prices.find((price) => price.product_type === type)?.price ?? 0;
  const total = cart.reduce((sum, line) => sum + line.quantity * priceOf(line.product_type), 0);
  const selectedCity = cities.find((city) => city.id === cityId);
  const hasPreorder = cart.some((line) => line.preorder);
  const hasRegular = cart.some((line) => !line.preorder);
  const canOrder = customerName.trim().length > 1 && cityId.length > 0 && cart.length > 0;

  const addToCart = (line: CartLine) => {
    setCart((current) => {
      const index = current.findIndex((entry) => entry.product_type === line.product_type && entry.color === line.color && entry.size === line.size && entry.preorder === line.preorder);
      if (index < 0) return [...current, line];
      return current.map((entry, entryIndex) => entryIndex === index ? { ...entry, quantity: entry.quantity + line.quantity } : entry);
    });
  };

  const submit = async () => {
    setSubmitting(true);
    const regular = cart.filter((line) => !line.preorder).map(({ preorder: _preorder, ...line }) => ({
      type: line.product_type, color: line.color, size: line.size, quantity: line.quantity,
    }));
    const preorders = cart.filter((line) => line.preorder).map(({ preorder: _preorder, ...line }) => ({
      type: line.product_type, color: line.color, size: line.size, quantity: line.quantity,
    }));
    try {
      if (preorders.length > 0) {
        const { data, error } = await supabase.from("amad_settings")
          .select("is_enabled")
          .eq("setting_key", "preorders_enabled")
          .maybeSingle();
        if (error) throw error;
        if (!data?.is_enabled) {
          setPreordersEnabled(false);
          throw new Error("Précommandes temporairement désactivées");
        }
      }
      if (regular.length > 0) {
        const { error } = await supabase.rpc("amad_place_order", {
          _customer_name: customerName.trim(), _city_id: cityId, _items: regular,
        });
        if (error) throw error;
      }
      if (preorders.length > 0) {
        const { error } = await supabase.rpc("amad_place_preorder", {
          _customer_name: customerName.trim(), _city_id: cityId, _items: preorders,
        });
        if (error) throw error;
      }
      toast.success("Commande enregistrée", {
        description: hasPreorder ? "Les pré-commandes seront confirmées dès que le stock sera disponible." : "Merci, votre commande a bien été reçue.",
      });
      setCart([]);
      setCustomerName("");
      setConfirmOpen(false);
      await refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Une erreur est survenue.";
      const preordersDisabled = message.toLocaleLowerCase("fr-FR").includes("précommandes temporairement désactivées");
      const description = message.includes("Stock insuffisant")
        ? "Le stock vient de changer. Vérifiez votre sélection et réessayez."
        : preordersDisabled
          ? "Les articles sans stock ne peuvent pas être commandés pour le moment."
        : message.includes("Nom")
          ? "Veuillez renseigner votre nom et prénom."
          : "La commande n’a pas pu être enregistrée.";
      toast.error(preordersDisabled ? "Précommandes suspendues" : "Commande échouée", { description });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <section className="bg-primary text-primary-foreground">
        <div className="container mx-auto flex flex-wrap items-center gap-5 px-4 py-8 md:py-10">
          <span className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-primary-foreground p-2">
            <img src={AMAD_LOGO_URL} alt="Logo AMAD" className="max-h-full max-w-full object-contain" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary-foreground/70">Événement AMAD</p>
            <h1 className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">La boutique AMAD</h1>
            <p className="mt-2 max-w-xl text-sm text-primary-foreground/80">
              {preordersEnabled
                ? "Vêtements et pins de l’événement, disponibles en commande ou en pré-commande."
                : "Commandez les articles disponibles en stock. Les précommandes sont temporairement suspendues."}
            </p>
          </div>
        </div>
      </section>

      <div className="container mx-auto grid gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-10">
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="customer-name">Nom et prénom</Label>
              <Input id="customer-name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Votre nom complet" maxLength={120} />
            </div>
            <div className="space-y-2">
              <Label>Ville</Label>
              <Select value={cityId} onValueChange={setCityId}>
                <SelectTrigger><SelectValue placeholder={cities.length ? "Choisissez votre ville" : "Aucune ville configurée"} /></SelectTrigger>
                <SelectContent>{cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Collection officielle</p>
              <h2 className="font-display text-2xl font-semibold">Articles AMAD</h2>
            </div>
            <div className="flex gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">En stock</Badge>
              {preordersEnabled && <Badge variant="outline" className="gap-1 border-warning text-warning"><Clock className="h-3 w-3" />Pré-commande</Badge>}
            </div>
          </div>

          {loaded && cards.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Aucun article n’est encore proposé.</CardContent></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {cards.map(({ variant, sizes, hasStock }) => (
                <ProductCard
                  key={variant.id}
                  variant={variant}
                  sizes={sizes}
                  hasStock={hasStock}
                  preordersEnabled={preordersEnabled}
                  price={priceOf(variant.product_type)}
                  onAdd={(size, quantity, preorder) => addToCart({
                    product_type: variant.product_type,
                    color: variant.color,
                    size,
                    quantity,
                    preorder,
                  })}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="h-fit lg:sticky lg:top-20">
          <Card className="border-primary/10 shadow-[var(--shadow-card)]">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><ShoppingCart className="h-5 w-5 text-accent" />Votre panier</h2>
                <Badge variant="secondary">{cart.reduce((sum, line) => sum + line.quantity, 0)} art.</Badge>
              </div>
              {cart.length === 0 && <p className="text-sm text-muted-foreground">Votre sélection apparaîtra ici.</p>}
              <ul className="space-y-3">
                {cart.map((line, index) => (
                  <li key={`${line.product_type}-${line.color}-${line.size}-${line.preorder}`} className="flex items-start justify-between gap-2 border-b border-border pb-3 text-sm">
                    <div>
                      <div className="font-medium">{AMAD_PRODUCT_LABEL[line.product_type]} · {line.color}</div>
                      <div className="text-muted-foreground">{line.size === "unique" ? "Taille unique" : `Taille ${line.size}`} × {line.quantity}</div>
                      {line.preorder && <Badge variant="outline" className="mt-1 gap-1 border-warning text-warning"><Clock className="h-3 w-3" />Pré-commande</Badge>}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="whitespace-nowrap">{formatMoney(line.quantity * priceOf(line.product_type))}</span>
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Retirer du panier" title="Retirer" onClick={() => setCart((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              {cart.length > 0 && (
                <div className="mt-4 border-t border-border pt-3">
                  <div className="flex items-center justify-between font-semibold"><span>Total</span><span>{formatMoney(total)}</span></div>
                  {hasPreorder && hasRegular && <p className="mt-2 text-xs text-muted-foreground">La sélection sera enregistrée en commande et pré-commande séparées.</p>}
                </div>
              )}
              <Button className="mt-5 w-full" disabled={!canOrder} onClick={() => setConfirmOpen(true)}>
                {hasPreorder && !hasRegular ? "Pré-commander" : "Passer commande"}
              </Button>
              {!canOrder && <p className="mt-2 text-center text-xs text-muted-foreground">Renseignez votre nom, votre ville et choisissez au moins un article.</p>}
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer votre {hasPreorder && !hasRegular ? "pré-commande" : "commande"}</DialogTitle>
            <DialogDescription>Vérifiez les détails avant de valider.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div><span className="text-muted-foreground">Client :</span> <strong>{customerName}</strong></div>
            <div><span className="text-muted-foreground">Ville :</span> <strong>{selectedCity?.name ?? "—"}</strong></div>
            <ul className="divide-y divide-border rounded-sm border border-border">
              {cart.map((line) => (
                <li key={`${line.product_type}-${line.color}-${line.size}-${line.preorder}`} className="flex justify-between gap-3 px-3 py-2">
                  <span>{AMAD_PRODUCT_LABEL[line.product_type]} · {line.color} · {line.size} × {line.quantity}{line.preorder ? " · Pré-commande" : ""}</span>
                  <span className="whitespace-nowrap">{formatMoney(line.quantity * priceOf(line.product_type))}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-border pt-3 font-semibold"><span>Total</span><span>{formatMoney(total)}</span></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>Modifier</Button>
            <Button onClick={() => void submit()} disabled={submitting}>{submitting ? "Envoi…" : "Confirmer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductCard({ variant, sizes, hasStock, preordersEnabled, price, onAdd }: {
  variant: Variant;
  sizes: SizeAvailability[];
  hasStock: boolean;
  preordersEnabled: boolean;
  price: number;
  onAdd: (size: string, quantity: number, preorder: boolean) => void;
}) {
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [imageFailed, setImageFailed] = useState(false);
  const selected = sizes.find((entry) => entry.size === size);
  const preorder = Boolean(selected && selected.remaining === 0 && preordersEnabled);
  const unavailable = Boolean(selected && selected.remaining === 0 && !preordersEnabled);
  const maximum = preorder ? 99 : Math.max(1, selected?.remaining ?? 1);

  return (
    <Card className="overflow-hidden shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-elegant)]">
      <div className="relative flex aspect-[4/3] items-center justify-center bg-muted">
        {variant.image_url && !imageFailed ? (
          <img src={variant.image_url} alt={`${AMAD_PRODUCT_LABEL[variant.product_type]} ${variant.color}`} className="h-full w-full object-cover" loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground"><Package className="h-10 w-10" /><span className="text-xs">Visuel à venir</span></div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <Badge className="bg-background/90 text-foreground">{variant.color}</Badge>
          <Badge variant={hasStock ? "secondary" : "outline"} className={!hasStock && preordersEnabled ? "gap-1 border-warning bg-background/90 text-warning" : "bg-background/90"}>
            {hasStock ? "En stock" : preordersEnabled ? <><Clock className="h-3 w-3" />Pré-commande</> : "Indisponible"}
          </Badge>
        </div>
      </div>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold leading-tight">{AMAD_PRODUCT_LABEL[variant.product_type]}</h3>
            {variant.product_type === "pin" && <p className="mt-1 text-xs text-muted-foreground">Taille unique · {variant.color}</p>}
          </div>
          <span className="shrink-0 text-sm font-semibold text-accent">{formatMoney(price)}</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_76px_40px] gap-2">
          <Select value={size} onValueChange={(value) => { setSize(value); setQuantity(1); }}>
            <SelectTrigger><SelectValue placeholder="Taille" /></SelectTrigger>
            <SelectContent>
              {sizes.map((entry) => <SelectItem key={entry.size} value={entry.size} disabled={entry.remaining === 0 && !preordersEnabled}>{entry.size === "unique" ? "Unique" : entry.size} · {entry.remaining > 0 ? `${entry.remaining} dispo` : preordersEnabled ? "pré-cmd" : "indisponible"}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="number" min={1} max={maximum} value={quantity} aria-label="Quantité" disabled={!size} onChange={(event) => setQuantity(Math.max(1, Math.min(maximum, Number.parseInt(event.target.value, 10) || 1)))} />
          <Button size="icon" variant={preorder ? "outline" : "default"} disabled={!size || unavailable} onClick={() => { onAdd(size, quantity, preorder); setQuantity(1); }} title={preorder ? "Ajouter en pré-commande" : "Ajouter au panier"} aria-label={preorder ? "Ajouter en pré-commande" : "Ajouter au panier"}>
            {preorder ? <Clock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>
        {preorder && <p className="flex items-center gap-1 text-xs text-warning"><Clock className="h-3 w-3" />Cette taille sera pré-commandée.</p>}
        {unavailable && <p className="text-xs text-muted-foreground">Précommandes suspendues pour cette taille.</p>}
      </CardContent>
    </Card>
  );
}