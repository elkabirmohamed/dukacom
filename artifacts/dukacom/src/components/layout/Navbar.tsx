import { Link, useLocation } from "wouter";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut, User, Store, ShieldCheck, LayoutGrid, Moon, Sun, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFavorites } from "@/lib/favorites";

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // next-themes rend un thème côté serveur inconnu jusqu'au montage client ;
  // on évite le flash en n'affichant l'icône qu'après mount.
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return <Button variant="ghost" size="icon" aria-label="Basculer le thème" className="h-9 w-9" />;
  }
  const isDark = theme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9"
      aria-label={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
      title={isDark ? "Mode clair" : "Mode sombre"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <rect x="6" y="2" width="20" height="28" rx="4" fill="#1B3A6B" />
        <rect x="8" y="4" width="16" height="20" rx="2" fill="white" />
        <path
          d="M11 12h10l-1 8H12l-1-8z"
          fill="#25D366"
          stroke="#25D366"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M13 10v2a3 3 0 006 0v-2" stroke="#25D366" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="27" r="1.5" fill="white" />
      </svg>
      <span className="font-bold text-xl tracking-tight text-primary">DukaCom</span>
    </div>
  );
}

export function Navbar() {
  const { currentUser, userDoc, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { count: favCount } = useFavorites();

  const handleLogout = async () => {
    await logout();
    setLocation("/");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center">
            <Logo />
          </Link>
          <nav className="hidden md:flex items-center gap-1 text-sm">
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <Link href="/">
                <LayoutGrid className="w-4 h-4 mr-1.5" />
                Catalogue
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <Link href="/boutiques">
                <Store className="w-4 h-4 mr-1.5" />
                Boutiques
              </Link>
            </Button>
          </nav>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" asChild className="relative h-9 w-9" title="Mes favoris">
            <Link href="/favoris">
              <Heart className="h-5 w-5" />
              {favCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                  {favCount > 9 ? "9+" : favCount}
                </span>
              )}
            </Link>
          </Button>
          <ThemeToggle />
          {!currentUser ? (
            <>
              <Button variant="ghost" asChild className="hidden sm:inline-flex" size="sm">
                <Link href="/connexion">Connexion</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/inscription">
                  <Store className="w-4 h-4 mr-1.5" />
                  Devenir vendeur
                </Link>
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {(userDoc?.isAdmin || userDoc?.role === "admin") && (
                <Button variant="ghost" size="icon" asChild title="Administration">
                  <Link href="/admin">
                    <ShieldCheck className="w-5 h-5 text-destructive" />
                  </Link>
                </Button>
              )}
              
              {userDoc?.role === "vendeur" ? (
                <Button variant="ghost" size="sm" asChild className="gap-2">
                  <Link href="/tableau-de-bord">
                    <Store className="w-4 h-4" />
                    <span className="hidden sm:inline">Tableau de bord</span>
                  </Link>
                </Button>
              ) : (
                <Button variant="ghost" size="sm" asChild className="gap-2">
                  <Link href="/espace-membre">
                    <User className="w-4 h-4" />
                    <span className="hidden sm:inline">Mon Espace</span>
                  </Link>
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={handleLogout} title="Se déconnecter">
                <LogOut className="w-5 h-5" />
              </Button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
