import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Download, Loader2, Upload } from "lucide-react";
import {
  AMAD_PRODUCT_LABEL, AMAD_PRODUCT_TYPES, amadSizesForType, isAmadProductType,
  type AmadProductType,
} from "@/lib/catalog";

type City = { id: string; name: string };
type Variant = { id: string; product_type: AmadProductType; color: string; is_active: boolean };
type StockRow = { city_id: string; product_type: AmadProductType; color: string; size: string; quantity: number };
type PriceRow = { product_type: AmadProductType; price: number };

function parseCsvRow(row: string, delimiter: string) {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < row.length; index += 1) {
    const character = row[index];
    if (character === '"' && quoted && row[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += character;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function AmadStockPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isSupervisor = roles.includes("supervisor") || roles.includes("admin");
  const [cities, setCities] = useState<City[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [cityId, setCityId] = useState("");
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login" });
  }, [user, loading, navigate]);

  const refresh = async () => {
    const [cityResult, stockResult, variantResult, priceResult] = await Promise.all([
      supabase.from("cities").select("id,name").order("name"),
      supabase.from("amad_city_stock").select("city_id,product_type,color,size,quantity"),
      supabase.from("amad_product_variants").select("id,product_type,color,is_active").order("product_type").order("color"),
      supabase.from("amad_product_prices").select("product_type,price"),
    ]);
    const error = cityResult.error ?? stockResult.error ?? variantResult.error ?? priceResult.error;
    if (error) toast.error("Impossible de charger le stock.");
    setCities(cityResult.data ?? []);
    setStock((stockResult.data ?? []) as StockRow[]);
    setVariants((variantResult.data ?? []) as Variant[]);
    setPrices((priceResult.data ?? []) as PriceRow[]);
    if (!cityId && cityResult.data?.[0]) setCityId(cityResult.data[0].id);
  };

  useEffect(() => { if (user && isSupervisor) void refresh(); }, [user, isSupervisor]);

  const keyOf = (type: AmadProductType, color: string, size: string) => JSON.stringify([type, color, size]);
  const cityStock = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stock) if (row.city_id === cityId) map.set(keyOf(row.product_type, row.color, row.size), row.quantity);
    return map;
  }, [stock, cityId]);
  const globalStock = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stock) {
      const key = keyOf(row.product_type, row.color, row.size);
      map.set(key, (map.get(key) ?? 0) + row.quantity);
    }
    return map;
  }, [stock]);
  const activeVariants = variants.filter((variant) => variant.is_active);
  const priceOf = (type: AmadProductType) => prices.find((price) => price.product_type === type)?.price ?? 0;
  const valueOf = (type: AmadProductType, color: string, size: string) => {
    const key = keyOf(type, color, size);
    return edits[key] ?? cityStock.get(key) ?? 0;
  };

  const save = async () => {
    if (!cityId || Object.keys(edits).length === 0) return;
    setSaving(true);
    const rows = Object.entries(edits).map(([key, quantity]) => {
      const [product_type, color, size] = JSON.parse(key) as [AmadProductType, string, string];
      return { city_id: cityId, product_type, color, size, quantity: Math.max(0, Math.trunc(quantity)) };
    });
    const { error } = await supabase.from("amad_city_stock").upsert(rows, { onConflict: "city_id,product_type,color,size" });
    setSaving(false);
    if (error) toast.error("Enregistrement impossible", { description: error.message });
    else {
      toast.success("Stock AMAD mis à jour");
      setEdits({});
      await refresh();
    }
  };

  const savePrice = async (type: AmadProductType, price: number) => {
    const { error } = await supabase.from("amad_product_prices").upsert({ product_type: type, price, updated_at: new Date().toISOString() }, { onConflict: "product_type" });
    if (error) toast.error("Prix non enregistré", { description: error.message });
    else {
      toast.success("Prix mis à jour");
      await refresh();
    }
  };

  const downloadTemplate = () => {
    const delimiter = ";";
    const rows = [["ville", "type", "couleur", "taille", "quantite"].join(delimiter)];
    const sampleCity = cities[0]?.name ?? "Ville";
    for (const variant of activeVariants) {
      for (const size of amadSizesForType(variant.product_type)) {
        rows.push([sampleCity, variant.product_type, variant.color, size, "0"].map(csvCell).join(delimiter));
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" }));
    link.download = "modele-stock-amad.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const importCsv = async (file: File) => {
    setImporting(true);
    try {
      const lines = (await file.text()).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      if (lines.length < 2) throw new Error("Le fichier ne contient aucune ligne de stock.");
      const delimiter = lines[0].includes(";") ? ";" : ",";
      const header = parseCsvRow(lines[0], delimiter).map((value) => value.toLocaleLowerCase("fr-FR"));
      const indexOf = (name: string) => header.indexOf(name);
      const cityIndex = indexOf("ville");
      const typeIndex = indexOf("type");
      const colorIndex = indexOf("couleur");
      const sizeIndex = indexOf("taille");
      const quantityIndex = indexOf("quantite");
      if ([cityIndex, typeIndex, colorIndex, sizeIndex, quantityIndex].some((index) => index < 0)) {
        throw new Error("Entêtes requises : ville, type, couleur, taille, quantite.");
      }
      const cityByName = new Map(cities.map((city) => [city.name.toLocaleLowerCase("fr-FR").trim(), city.id]));
      const variantKeys = new Set(activeVariants.map((variant) => `${variant.product_type}|${variant.color.toLocaleLowerCase("fr-FR")}`));
      const rows = new Map<string, StockRow>();
      const rowErrors: string[] = [];
      for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
        const cells = parseCsvRow(lines[lineIndex], delimiter);
        const lineNumber = lineIndex + 1;
        const cityName = cells[cityIndex] ?? "";
        const city = cityByName.get(cityName.toLocaleLowerCase("fr-FR").trim());
        const productType = cells[typeIndex] ?? "";
        const color = cells[colorIndex] ?? "";
        const size = cells[sizeIndex] ?? "";
        const quantityValue = cells[quantityIndex] ?? "";
        const quantity = Number(quantityValue);
        if (!city) { rowErrors.push(`Ligne ${lineNumber} : ville inconnue.`); continue; }
        if (!isAmadProductType(productType) || !variantKeys.has(`${productType}|${color.toLocaleLowerCase("fr-FR")}`)) { rowErrors.push(`Ligne ${lineNumber} : article/couleur introuvable.`); continue; }
        if (!amadSizesForType(productType).includes(size)) { rowErrors.push(`Ligne ${lineNumber} : taille invalide.`); continue; }
        if (!Number.isInteger(quantity) || quantity < 0) { rowErrors.push(`Ligne ${lineNumber} : quantité invalide.`); continue; }
        const row = { city_id: city, product_type: productType, color, size, quantity };
        rows.set(keyOf(productType, color, size) + `|${city}`, row);
      }
      if (rows.size === 0) throw new Error(rowErrors[0] ?? "Aucune ligne valide à importer.");
      const { error } = await supabase.from("amad_city_stock").upsert([...rows.values()], { onConflict: "city_id,product_type,color,size" });
      if (error) throw error;
      toast.success(`${rows.size} lignes importées`, { description: rowErrors.length ? `${rowErrors.length} ligne(s) ignorée(s).` : undefined });
      await refresh();
    } catch (error) {
      toast.error("Import échoué", { description: error instanceof Error ? error.message : "Vérifiez votre fichier CSV." });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (loading || !user) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground"><Loader2 className="mr-2 inline animate-spin" />Chargement…</div>;
  if (!isSupervisor) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Accès réservé aux superviseurs et administrateurs.</div>;

  return (
    <div className="container mx-auto space-y-8 px-4 py-8 md:py-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Espace staff AMAD</p>
        <h1 className="font-display text-4xl font-semibold">Stock et tarifs</h1>
        <p className="text-sm text-muted-foreground">Le stock global correspond à la somme du stock de chaque ville.</p>
      </header>

      <Card>
        <CardHeader><CardTitle className="font-display">Prix par article</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AMAD_PRODUCT_TYPES.map((type) => {
            const price = priceOf(type);
            return <div key={type} className="space-y-2 border border-border p-4">
              <h2 className="font-semibold">{AMAD_PRODUCT_LABEL[type]}</h2>
              <label className="text-xs text-muted-foreground" htmlFor={`price-${type}`}>Prix unitaire (MAD)</label>
              <Input key={`${type}-${price}`} id={`price-${type}`} type="number" min={0} step="0.01" defaultValue={price} onBlur={(event) => {
                const nextPrice = Number.parseFloat(event.currentTarget.value);
                if (Number.isFinite(nextPrice) && nextPrice >= 0 && nextPrice !== price) void savePrice(type, nextPrice);
              }} />
            </div>;
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div><CardTitle className="font-display">Quantités par ville</CardTitle><p className="mt-1 text-sm text-muted-foreground">Le total à côté de chaque taille regroupe toutes les villes.</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void importCsv(file); }} />
            <Button variant="outline" size="sm" onClick={downloadTemplate}><Download className="mr-1 h-4 w-4" />Modèle CSV</Button>
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={importing}><Upload className="mr-1 h-4 w-4" />{importing ? "Import…" : "Importer"}</Button>
            <Select value={cityId} onValueChange={(value) => { setCityId(value); setEdits({}); }}>
              <SelectTrigger className="w-52"><SelectValue placeholder="Choisissez une ville" /></SelectTrigger>
              <SelectContent>{cities.map((city) => <SelectItem key={city.id} value={city.id}>{city.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={() => void save()} disabled={saving || !cityId || Object.keys(edits).length === 0}>{saving ? "Enregistrement…" : `Enregistrer (${Object.keys(edits).length})`}</Button>
          </div>
        </CardHeader>
        <CardContent>
          {cities.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Aucune ville configurée.</p> : activeVariants.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Ajoutez d’abord les couleurs AMAD dans l’administration.</p> : !cityId ? <p className="py-8 text-center text-sm text-muted-foreground">Choisissez une ville.</p> : (
            <div className="space-y-7">
              {AMAD_PRODUCT_TYPES.map((type) => {
                const typeVariants = variants.filter((variant) => variant.product_type === type);
                if (typeVariants.length === 0) return null;
                return <section key={type}>
                  <div className="mb-2 flex items-center gap-2"><h2 className="font-display text-xl font-semibold">{AMAD_PRODUCT_LABEL[type]}</h2>{typeVariants.some((variant) => !variant.is_active) && <Badge variant="outline">Inclut les couleurs archivées</Badge>}</div>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow><TableHead>Couleur</TableHead>{amadSizesForType(type).map((size) => <TableHead key={size} className="text-center">{size === "unique" ? "Unique" : size}</TableHead>)}</TableRow></TableHeader>
                      <TableBody>{typeVariants.map((variant) => <TableRow key={variant.id} className={!variant.is_active ? "opacity-60" : ""}>
                        <TableCell className="font-medium">{variant.color}{!variant.is_active && <span className="ml-2 text-xs text-muted-foreground">Archivée</span>}</TableCell>
                        {amadSizesForType(type).map((size) => {
                          const key = keyOf(type, variant.color, size);
                          const total = globalStock.get(key) ?? 0;
                          return <TableCell key={size} className="text-center">
                            <Input type="number" min={0} aria-label={`${variant.color}, ${size}`} className="mx-auto h-9 w-20 text-center" value={valueOf(type, variant.color, size)} onChange={(event) => setEdits((current) => ({ ...current, [key]: Math.max(0, Number.parseInt(event.currentTarget.value, 10) || 0) }))} />
                            <span className="mt-1 block text-[10px] text-muted-foreground">global : {total}</span>
                          </TableCell>;
                        })}
                      </TableRow>)}</TableBody>
                    </Table>
                  </div>
                </section>;
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}