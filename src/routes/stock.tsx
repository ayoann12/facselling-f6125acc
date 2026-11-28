import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AmadStockPage } from "@/components/amad/StockPage";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { PRODUCT_TYPES, TYPE_LABEL, COLOR_LABEL, sizesForType, colorsForType, type ProductType, type ProductColor, type ProductSize } from "@/lib/catalog";
import { Loader2, Upload, Download } from "lucide-react";
import { useRef } from "react";

export const Route = createFileRoute("/stock")({
  head: () => ({ meta: [
    { title: "Stock AMAD — Gestion par ville" },
    { name: "description", content: "Gérez les quantités AMAD par ville, les tarifs et les importations de stock." },
    { property: "og:title", content: "Stock AMAD — Gestion par ville" },
    { property: "og:description", content: "Gérez les quantités AMAD par ville, les tarifs et les importations de stock." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AmadStockPage,
});

type City = { id: string; name: string };
type StockRow = { id?: string; city_id: string; type: ProductType; color: ProductColor; size: ProductSize; quantity: number };

function StockPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isSuper = roles.includes("supervisor") || roles.includes("admin");

  const [cities, setCities] = useState<City[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [cityId, setCityId] = useState<string>("");
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [prices, setPrices] = useState<{ type: ProductType; price: number }[]>([]);
  const [images, setImages] = useState<{ type: ProductType; color: ProductColor; image_url: string | null }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => { if (!loading && !user) navigate({ to: "/login" }); }, [user, loading, navigate]);

  const refresh = async () => {
    const [c, s, p, img] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("city_stock").select("*"),
      supabase.from("product_prices").select("type,price"),
      supabase.from("product_images").select("type,color,image_url"),
    ]);
    setCities(c.data ?? []);
    setStock((s.data ?? []) as StockRow[]);
    setPrices((p.data ?? []) as any);
    setImages((img.data ?? []) as any);
    if (!cityId && c.data?.[0]) setCityId(c.data[0].id);
  };
  useEffect(() => { if (user && isSuper) refresh(); }, [user, isSuper]);

  const keyOf = (t: ProductType, col: ProductColor, sz: ProductSize) => `${t}|${col}|${sz}`;

  const cityStockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stock) if (s.city_id === cityId) m.set(keyOf(s.type, s.color, s.size), s.quantity);
    return m;
  }, [stock, cityId]);

  const globalStockMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stock) {
      const k = keyOf(s.type, s.color, s.size);
      m.set(k, (m.get(k) ?? 0) + s.quantity);
    }
    return m;
  }, [stock]);

  const valueOf = (t: ProductType, col: ProductColor, sz: ProductSize) => {
    const k = keyOf(t, col, sz);
    return edits[k] !== undefined ? edits[k] : (cityStockMap.get(k) ?? 0);
  };

  const save = async () => {
    setSaving(true);
    const rows = Object.entries(edits).map(([k, v]) => {
      const [type, color, size] = k.split("|") as [ProductType, ProductColor, ProductSize];
      return { city_id: cityId, type, color, size, quantity: Math.max(0, v | 0) };
    });
    if (rows.length === 0) { setSaving(false); return; }
    const { error } = await supabase.from("city_stock").upsert(rows, { onConflict: "city_id,type,color,size" });
    setSaving(false);
    if (error) toast.error("Erreur enregistrement", { description: error.message });
    else { toast.success("Stock mis à jour"); setEdits({}); refresh(); }
  };

  const savePrice = async (t: ProductType, price: number) => {
    const { error } = await supabase.from("product_prices").update({ price, updated_at: new Date().toISOString() }).eq("type", t);
    if (error) toast.error(error.message); else toast.success("Prix mis à jour");
    refresh();
  };
  const saveImage = async (t: ProductType, col: ProductColor, image_url: string) => {
    const { error } = await supabase
      .from("product_images")
      .upsert({ type: t, color: col, image_url: image_url || null, updated_at: new Date().toISOString() }, { onConflict: "type,color" });
    if (error) toast.error(error.message); else { toast.success("Image mise à jour"); refresh(); }
  };

  const downloadTemplate = () => {
    const header = "ville,type,couleur,taille,quantite";
    const sampleCity = cities[0]?.name ?? "Casablanca";
    const lines = [header];
    for (const t of PRODUCT_TYPES) {
      for (const c of colorsForType(t)) {
        for (const s of sizesForType(t)) lines.push(`${sampleCity},${t},${c},${s},0`);
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "stock-template.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (rows.length < 2) throw new Error("Fichier vide");
      const header = rows[0].toLowerCase().split(/[,;]/).map((h) => h.trim());
      const idx = (k: string) => header.findIndex((h) => h === k);
      const iCity = idx("ville"), iType = idx("type"), iColor = idx("couleur"), iSize = idx("taille"), iQty = idx("quantite");
      if ([iCity, iType, iColor, iSize, iQty].some((x) => x < 0)) {
        throw new Error("Entêtes requis: ville,type,couleur,taille,quantite");
      }
      const cityByName = new Map(cities.map((c) => [c.name.toLowerCase().trim(), c.id]));
      const upserts: StockRow[] = [];
      const errors: string[] = [];
      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i].split(/[,;]/).map((c) => c.trim());
        const cityName = cells[iCity];
        const cid = cityByName.get(cityName?.toLowerCase());
        if (!cid) { errors.push(`L${i + 1}: ville inconnue "${cityName}"`); continue; }
        const t = cells[iType] as ProductType;
        const c = cells[iColor] as ProductColor;
        const s = cells[iSize] as ProductSize;
        const q = parseInt(cells[iQty]);
        if (isNaN(q) || q < 0) { errors.push(`L${i + 1}: quantité invalide`); continue; }
        upserts.push({ city_id: cid, type: t, color: c, size: s, quantity: q });
      }
      if (upserts.length === 0) throw new Error("Aucune ligne valide");
      const { error } = await supabase.from("city_stock").upsert(upserts, { onConflict: "city_id,type,color,size" });
      if (error) throw error;
      toast.success(`${upserts.length} lignes importées${errors.length ? ` · ${errors.length} ignorées` : ""}`);
      if (errors.length) console.warn("Import errors:", errors);
      refresh();
    } catch (e: any) {
      toast.error("Import échoué", { description: e.message });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const imageOf = (t: ProductType, col: ProductColor) =>
    images.find((i) => i.type === t && i.color === col)?.image_url ?? "";

  if (loading || !user) return <div className="container mx-auto px-4 py-20 text-center"><Loader2 className="inline animate-spin mr-2" />Chargement…</div>;
  if (!isSuper) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Accès réservé aux superviseurs.</div>;

  return (
    <div className="container mx-auto px-4 py-10 space-y-8">
      <header>
        <h1 className="text-3xl font-display font-semibold">Gestion du stock</h1>
        <p className="text-sm text-muted-foreground">Définissez le stock par ville. Le stock global = somme de toutes les villes.</p>
      </header>

      <Card>
        <CardHeader><CardTitle className="font-display">Prix par type</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          {prices.map((p) => (
            <div key={p.type} className="space-y-2 border border-border rounded-md p-4">
              <h3 className="font-semibold">{TYPE_LABEL[p.type]}</h3>
              <label className="text-xs text-muted-foreground">Prix unitaire (MAD)</label>
              <Input type="number" min={0} step="0.01" defaultValue={Number(p.price)}
                onBlur={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v) && v !== Number(p.price)) savePrice(p.type, v); }} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-display">Visuels par type et couleur</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          {PRODUCT_TYPES.map((t) => (
            <div key={t}>
              <h3 className="font-display font-semibold mb-3">{TYPE_LABEL[t]}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {colorsForType(t).map((c) => {
                  const url = imageOf(t, c);
                  return (
                    <div key={c} className="space-y-2 border border-border rounded-md p-3">
                      <div className="text-sm font-medium">{COLOR_LABEL[c]}</div>
                      <Input defaultValue={url} placeholder="https://…"
                        onBlur={(e) => { if (e.target.value !== url) saveImage(t, c, e.target.value); }} />
                      {url && <img src={url} alt={`${t} ${c}`} className="h-24 w-24 object-cover rounded" />}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
          <CardTitle className="font-display">Stock par ville</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); }} />
            <Button variant="outline" size="sm" onClick={downloadTemplate} title="Télécharger un modèle CSV">
              <Download className="h-4 w-4 mr-1" />Modèle CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={importing}>
              <Upload className="h-4 w-4 mr-1" />{importing ? "Import…" : "Importer CSV"}
            </Button>
            <Select value={cityId} onValueChange={(v) => { setCityId(v); setEdits({}); }}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Choisissez une ville" /></SelectTrigger>
              <SelectContent>
                {cities.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={save} disabled={saving || Object.keys(edits).length === 0}>{saving ? "Enregistrement…" : `Enregistrer (${Object.keys(edits).length})`}</Button>
          </div>
        </CardHeader>
        <CardContent>
          {cities.length === 0 ? <p className="text-sm text-muted-foreground">Aucune ville. Demandez à l'admin d'en créer.</p> : !cityId ? <p className="text-sm text-muted-foreground">Choisissez une ville.</p> : (
            <div className="space-y-6">
              {PRODUCT_TYPES.map((t) => {
                const typeSizes = sizesForType(t);
                const typeColors = colorsForType(t);
                return (
                <div key={t}>
                  <h3 className="font-display font-semibold mb-2">{TYPE_LABEL[t]}</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Couleur</TableHead>
                          {typeSizes.map((s) => <TableHead key={s} className="text-center">{s}</TableHead>)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {typeColors.map((c) => (
                          <TableRow key={c}>
                            <TableCell className="font-medium">{COLOR_LABEL[c]}</TableCell>
                            {typeSizes.map((s) => {
                              const k = keyOf(t, c, s);
                              const g = globalStockMap.get(k) ?? 0;
                              return (
                                <TableCell key={s} className="text-center">
                                  <Input type="number" min={0} className="h-9 w-20 mx-auto text-center"
                                    value={valueOf(t, c, s)}
                                    onChange={(e) => setEdits((cur) => ({ ...cur, [k]: Math.max(0, parseInt(e.target.value) || 0) }))} />
                                  <span className="block text-[10px] text-muted-foreground mt-0.5">global: {g}</span>
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
