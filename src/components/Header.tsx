import { Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import logo from "@/assets/logo-vies-transformees.png";



export function Header() {
  const { user, roles, signOut } = useAuth();
  const navigate = useNavigate();
  const isAdmin = roles.includes("admin");
  const isSuper = roles.includes("supervisor");
  const isVendor = roles.includes("vendor");

  return (
    <header className="border-b border-border bg-background/80 backdrop-blur sticky top-0 z-40">
      <div className="container mx-auto flex items-center justify-between px-4 h-16">
        <Link to="/" className="flex items-center gap-2 font-display font-semibold text-lg text-foreground">
          <img src={logo} alt="Vies Transformées" className="h-9 w-9 object-contain" />
          <span>Vies Transformées</span>
        </Link>

        <nav className="flex items-center gap-1">
          <Link to="/" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
            Commander
          </Link>
          {(isVendor || isSuper || isAdmin) && (
            <Link to="/dashboard" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
              Commandes
            </Link>
          )}
          {(isSuper || isAdmin) && (
            <Link to="/stock" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
              Stock
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition" activeProps={{ className: "px-3 py-2 text-sm font-medium text-foreground" }}>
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
