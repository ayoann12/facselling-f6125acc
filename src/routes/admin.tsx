import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type AppRole } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Plus, Trash2 } from "lucide-react";
import { AMAD_PRODUCT_LABEL, AMAD_PRODUCT_TYPES, type AmadProductType } from "@/lib/catalog";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [
    { title: "Administration AMAD — Catalogue et comptes" },
    { name: "description", content: "Gérez le catalogue AMAD, les couleurs, les images, les villes et les accès de l’équipe." },
    { property: "og:title", content: "Administration AMAD — Catalogue et comptes" },
    { property: "og:description", content: "Gérez le catalogue AMAD, les couleurs, les images, les villes et les accès de l’équipe." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminPage,
});

type City = { id: string; name: string };
type Profile = { id: string; email: string; full_name: string | null };
type Role = { id: string; user_id: string; role: AppRole };
type VC = { id: string; user_id: string; city_id: string };
type AmadVariant = { id: string; product_type: AmadProductType; color: string; image_url: string | null; is_active: boolean };

function AdminPage() {
  const { user, roles, loading } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");

  const [cities, setCities] = useState<City[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [vendorCities, setVendorCities] = useState<VC[]>([]);
  const [variants, setVariants] = useState<AmadVariant[]>([]);
  const [newCity, setNewCity] = useState("");
  const [variantType, setVariantType] = useState<AmadProductType>("crewneck_sweatshirt");
  const [variantColor, setVariantColor] = useState("");
  const [variantImage, setVariantImage] = useState("");
  const [preordersEnabled, setPreordersEnabled] = useState<boolean | null>(null);
  const [savingPreorders, setSavingPreorders] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPwd, setNewUserPwd] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserRole, setNewUserRole] = useState<AppRole>("vendor");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!loading && !user) navigate({ to: "/login" }); }, [user, loading, navigate]);

  const refresh = async () => {
    const [c, p, r, vc, av, preorderSetting] = await Promise.all([
      supabase.from("cities").select("*").order("name"),
      supabase.from("profiles").select("*").order("created_at"),
      supabase.from("user_roles").select("*"),
      supabase.from("vendor_cities").select("*"),
      supabase.from("amad_product_variants").select("id,product_type,color,image_url,is_active").order("product_type").order("color"),
      supabase.from("amad_settings").select("is_enabled").eq("setting_key", "preorders_enabled").maybeSingle(),
    ]);
    setCities(c.data ?? []);
    setProfiles(p.data ?? []);
    setAllRoles((r.data ?? []) as Role[]);
    setVendorCities((vc.data ?? []) as VC[]);
    setVariants((av.data ?? []) as AmadVariant[]);
    if (preorderSetting.error) {
      setPreordersEnabled(null);
      toast.error("Paramètre de précommande indisponible", { description: preorderSetting.error.message });
    } else if (!preorderSetting.data) {
      setPreordersEnabled(null);
      toast.error("Paramètre de précommande introuvable", { description: "Appliquez la migration AMAD la plus récente." });
    } else {
      setPreordersEnabled(preorderSetting.data.is_enabled);
    }
  };
  useEffect(() => { if (user && isAdmin) refresh(); }, [user, isAdmin]);

  const togglePreorders = async (enabled: boolean) => {
    setSavingPreorders(true);
    const { error } = await supabase.from("amad_settings").upsert({
      setting_key: "preorders_enabled",
      is_enabled: enabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: "setting_key" });
    setSavingPreorders(false);
    if (error) toast.error("Paramètre non enregistré", { description: error.message });
    else {
      setPreordersEnabled(enabled);
      toast.success(enabled ? "Précommandes activées" : "Précommandes désactivées");
    }
  };

  const addCity = async () => {
    if (!newCity.trim()) return;
    const { error } = await supabase.from("cities").insert({ name: newCity.trim() });
    if (error) toast.error(error.message); else { setNewCity(""); refresh(); }
  };
  const delCity = async (id: string) => {
    if (!confirm("Supprimer cette ville ?")) return;
    const { error } = await supabase.from("cities").delete().eq("id", id);
    if (error) toast.error(error.message); else refresh();
  };

  const addVariant = async () => {
    const color = variantColor.trim();
    if (!color) { toast.error("Saisissez un nom de couleur."); return; }
    const duplicate = variants.some((variant) => variant.product_type === variantType && variant.color.localeCompare(color, "fr", { sensitivity: "base" }) === 0);
    if (duplicate) { toast.error("Cette couleur existe déjà pour cet article."); return; }
    const { error } = await supabase.from("amad_product_variants").insert({
      product_type: variantType,
      color,
      image_url: variantImage.trim() || null,
    });
    if (error) toast.error("Article non enregistré", { description: error.message });
    else {
      toast.success("Couleur ajoutée au catalogue AMAD");
      setVariantColor("");
      setVariantImage("");
      await refresh();
    }
  };

  const updateVariantColor = async (variant: AmadVariant, value: string) => {
    const color = value.trim();
    if (!color || color === variant.color) return;
    const duplicate = variants.some((current) => current.id !== variant.id && current.product_type === variant.product_type && current.color.localeCompare(color, "fr", { sensitivity: "base" }) === 0);
    if (duplicate) { toast.error("Cette couleur existe déjà pour cet article."); return; }
    const { error } = await supabase.from("amad_product_variants").update({ color, updated_at: new Date().toISOString() }).eq("id", variant.id);
    if (error) toast.error("Couleur non modifiée", { description: error.message });
    else { toast.success("Couleur mise à jour"); await refresh(); }
  };

  const updateVariantImage = async (variant: AmadVariant, value: string) => {
    const imageUrl = value.trim() || null;
    if (imageUrl === variant.image_url) return;
    const { error } = await supabase.from("amad_product_variants").update({ image_url: imageUrl, updated_at: new Date().toISOString() }).eq("id", variant.id);
    if (error) toast.error("Image non modifiée", { description: error.message });
    else { toast.success("Image mise à jour"); await refresh(); }
  };

  const toggleVariant = async (variant: AmadVariant) => {
    const { error } = await supabase.from("amad_product_variants").update({ is_active: !variant.is_active, updated_at: new Date().toISOString() }).eq("id", variant.id);
    if (error) toast.error("État du modèle non modifié", { description: error.message });
    else { toast.success(variant.is_active ? "Couleur retirée du catalogue public" : "Couleur publiée dans le catalogue"); await refresh(); }
  };

  const createUser = async () => {
    if (!newUserEmail || !newUserPwd) return;
    setBusy(true);
    // Sign up the new user (admin uses a separate flow; here we use public signup with auto-confirm enabled)
    const { data, error } = await supabase.auth.signUp({
      email: newUserEmail, password: newUserPwd,
      options: { data: { full_name: newUserName }, emailRedirectTo: window.location.origin },
    });
    if (error || !data.user) { setBusy(false); toast.error(error?.message ?? "Échec"); return; }
    // assign role
    await supabase.from("user_roles").insert({ user_id: data.user.id, role: newUserRole });
    // restore admin session (signUp may have switched session)
    await supabase.auth.signOut();
    toast.success("Compte créé. Reconnectez-vous.");
    setBusy(false);
    navigate({ to: "/login" });
  };

  const toggleRole = async (userId: string, role: AppRole, hasIt: boolean) => {
    if (hasIt) {
      const r = allRoles.find((x) => x.user_id === userId && x.role === role);
      if (r) await supabase.from("user_roles").delete().eq("id", r.id);
    } else {
      await supabase.from("user_roles").insert({ user_id: userId, role });
    }
    refresh();
  };

  const toggleVC = async (userId: string, cityId: string, hasIt: boolean) => {
    if (hasIt) {
      const r = vendorCities.find((x) => x.user_id === userId && x.city_id === cityId);
      if (r) await supabase.from("vendor_cities").delete().eq("id", r.id);
    } else {
      await supabase.from("vendor_cities").insert({ user_id: userId, city_id: cityId });
    }
    refresh();
  };

  if (loading || !user) return <div className="container mx-auto px-4 py-20 text-center"><Loader2 className="inline animate-spin mr-2" />Chargement…</div>;
  if (!isAdmin) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">Accès réservé à l'administrateur.</div>;

  return (
    <div className="container mx-auto px-4 py-10 space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Espace staff AMAD</p>
        <h1 className="font-display text-4xl font-semibold">Administration</h1>
        <p className="text-sm text-muted-foreground">Gérez les villes, comptes et droits.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="font-display">Précommandes AMAD</CardTitle>
          <p className="text-sm text-muted-foreground">Les commandes déjà enregistrées ne sont pas affectées par ce réglage.</p>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Switch
            id="amad-preorders-enabled"
            checked={preordersEnabled ?? false}
            onCheckedChange={(enabled) => void togglePreorders(enabled)}
            disabled={preordersEnabled === null || savingPreorders}
          />
          <Label htmlFor="amad-preorders-enabled">
            {preordersEnabled === null ? "Chargement du réglage…" : preordersEnabled ? "Précommandes activées" : "Précommandes désactivées"}
          </Label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display">Catalogue AMAD · couleurs et images</CardTitle>
          <p className="text-sm text-muted-foreground">Chaque couleur, y compris pour les pins, peut avoir son propre visuel. Une couleur archivée reste visible dans l’historique.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_2fr_auto] md:items-end">
            <div className="space-y-2">
              <Label>Article</Label>
              <Select value={variantType} onValueChange={(value) => { setVariantType(value as AmadProductType); setVariantColor(""); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{AMAD_PRODUCT_TYPES.map((type) => <SelectItem key={type} value={type}>{AMAD_PRODUCT_LABEL[type]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amad-color">Couleur</Label>
              <Input id="amad-color" value={variantColor} onChange={(event) => setVariantColor(event.target.value)} placeholder="Ex. Rouge, bleu…" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amad-image">Adresse de l’image</Label>
              <Input id="amad-image" value={variantImage} onChange={(event) => setVariantImage(event.target.value)} placeholder="https://…" />
            </div>
            <Button onClick={() => void addVariant()}><Plus className="mr-1 h-4 w-4" />Ajouter</Button>
          </div>
          {variants.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Aucune couleur créée.</p> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Article</TableHead><TableHead>Couleur</TableHead><TableHead>Adresse de l’image</TableHead><TableHead>État</TableHead><TableHead className="text-right">Catalogue</TableHead></TableRow></TableHeader>
                <TableBody>{variants.map((variant) => <TableRow key={variant.id}>
                  <TableCell className="font-medium">{AMAD_PRODUCT_LABEL[variant.product_type]}</TableCell>
                  <TableCell><Input key={`${variant.id}-${variant.color}`} defaultValue={variant.color} aria-label={`Couleur ${variant.color}`} onBlur={(event) => void updateVariantColor(variant, event.currentTarget.value)} /></TableCell>
                  <TableCell className="min-w-64"><Input key={`${variant.id}-${variant.image_url ?? "no-image"}`} defaultValue={variant.image_url ?? ""} placeholder="https://…" aria-label={`Image ${variant.color}`} onBlur={(event) => void updateVariantImage(variant, event.currentTarget.value)} /></TableCell>
                  <TableCell><Badge variant={variant.is_active ? "secondary" : "outline"}>{variant.is_active ? "Publiée" : "Archivée"}</Badge></TableCell>
                  <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => void toggleVariant(variant)} title={variant.is_active ? "Archiver cette couleur" : "Publier cette couleur"}>
                    {variant.is_active ? <><EyeOff className="mr-1 h-4 w-4" />Archiver</> : <><Eye className="mr-1 h-4 w-4" />Publier</>}
                  </Button></TableCell>
                </TableRow>)}</TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-display">Villes</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2 max-w-md">
            <Input value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="Nom de la ville" />
            <Button onClick={addCity}><Plus className="h-4 w-4 mr-1" />Ajouter</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {cities.map((c) => (
              <Badge key={c.id} variant="secondary" className="gap-2 pl-3 pr-1 py-1">
                {c.name}
                <button onClick={() => delCity(c.id)} className="p-1 hover:text-destructive rounded"><Trash2 className="h-3 w-3" /></button>
              </Badge>
            ))}
            {cities.length === 0 && <p className="text-sm text-muted-foreground">Aucune ville.</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-display">Créer un compte staff</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label>Nom complet</Label>
            <Input value={newUserName} onChange={(e) => setNewUserName(e.target.value)} />
          </div>
          <div>
            <Label>Rôle</Label>
            <Select value={newUserRole} onValueChange={(v) => setNewUserRole(v as AppRole)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="vendor">Vendeur</SelectItem>
                <SelectItem value="supervisor">Superviseur</SelectItem>
                <SelectItem value="admin">Administrateur</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Email</Label>
            <Input type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
          </div>
          <div>
            <Label>Mot de passe temporaire</Label>
            <Input type="password" value={newUserPwd} onChange={(e) => setNewUserPwd(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="sm:col-span-2">
            <Button onClick={createUser} disabled={busy}>{busy ? "Création…" : "Créer le compte"}</Button>
            <p className="text-xs text-muted-foreground mt-2">Note : la création vous déconnectera. Reconnectez-vous ensuite avec votre compte admin.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="font-display">Comptes et droits</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Compte</TableHead>
                  <TableHead>Rôles</TableHead>
                  <TableHead>Villes assignées (vendeur)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((p) => {
                  const userRoles = allRoles.filter((r) => r.user_id === p.id).map((r) => r.role);
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="font-medium">{p.full_name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">{p.email}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {(["admin", "supervisor", "vendor"] as AppRole[]).map((r) => {
                            const has = userRoles.includes(r);
                            return (
                              <button key={r} onClick={() => toggleRole(p.id, r, has)}
                                className={`text-xs px-2 py-1 rounded border transition ${has ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
                                {r === "admin" ? "Admin" : r === "supervisor" ? "Superviseur" : "Vendeur"}
                              </button>
                            );
                          })}
                        </div>
                      </TableCell>
                      <TableCell>
                        {userRoles.includes("vendor") ? (
                          <div className="flex flex-wrap gap-1">
                            {cities.map((c) => {
                              const has = vendorCities.some((vc) => vc.user_id === p.id && vc.city_id === c.id);
                              return (
                                <button key={c.id} onClick={() => toggleVC(p.id, c.id, has)}
                                  className={`text-xs px-2 py-1 rounded border transition ${has ? "bg-accent text-accent-foreground border-accent" : "border-border text-muted-foreground hover:bg-muted"}`}>
                                  {c.name}
                                </button>
                              );
                            })}
                          </div>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
