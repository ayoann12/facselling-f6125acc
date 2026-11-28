import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { AMAD_LOGO_URL } from "@/lib/catalog";

export function Header() {
  const { user, roles, signOut } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");
  const isSuper = roles.includes("supervisor");
  const isVendor = roles.includes("vendor");

  return (
    <header className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-40">
      <div className="container mx-auto flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2">
        <Link to="/" className="flex shrink-0 items-center gap-3 font-display font-semibold text-lg text-foreground">
          {/* <span className="flex h-10 w-16 items-center justify-center overflow-hidden rounded-sm bg-primary px-1">
            <img src={AMAD_LOGO_URL} alt="Logo AMAD" className="max-h-full max-w-full object-contain" />
          </span> */}
          <span>AMAD</span>
        </Link>

        <nav className="flex flex-wrap items-center justify-end gap-1">
          <Link to="/" className="px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
            Commander
          </Link>
          {(isVendor || isSuper || isAdmin) && (
            <Link to="/dashboard" className="px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
              Commandes
            </Link>
          )}
          {(isSuper || isAdmin) && (
            <Link to="/stock" className="px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
              Stock
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
              Admin
            </Link>
          )}
          {user ? (
            <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate({ to: "/" }); }}>
              <LogOut className="h-4 w-4 mr-1" /> Déconnexion
            </Button>
          ) : (
            <Link to="/login">
              <Button variant="outline" size="sm">Connexion staff</Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
