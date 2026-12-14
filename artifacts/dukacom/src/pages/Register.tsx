import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Store, User, Loader2, MessageCircle, Sparkles, TrendingUp, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Register() {
  const [role, setRole] = useState<"visiteur" | "vendeur" | null>(null);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return;
    setIsSubmitting(true);
    try {
      await register(email, nom, password, role);
      if (role === "vendeur") {
        setLocation("/configuration-entreprise");
      } else {
        setLocation("/");
      }
    } catch (err: any) {
      console.error(err);
      toast({ title: "Erreur d'inscription", description: err.message || "Une erreur est survenue.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex">
      {/* Panneau gauche — branding animé (caché sur mobile) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-primary via-primary to-[hsl(217_50%_20%)]">
        {/* Décor : formes flottantes animées */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-10 left-10 h-72 w-72 rounded-full bg-[hsl(var(--whatsapp))] opacity-20 blur-3xl animate-pulse" style={{ animationDuration: "4s" }} />
          <div className="absolute top-1/2 -right-20 h-80 w-80 rounded-full bg-emerald-300 opacity-10 blur-3xl animate-pulse" style={{ animationDuration: "6s", animationDelay: "1.5s" }} />
          <div className="absolute -bottom-16 left-1/3 h-64 w-64 rounded-full bg-white opacity-5 blur-3xl animate-pulse" style={{ animationDuration: "5s", animationDelay: "0.8s" }} />
        </div>

        {/* Contenu branding */}
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-16 text-primary-foreground">
          <div className="flex items-center gap-3 mb-8">
            <div className="h-14 w-14 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center border border-white/20">
              <Store className="h-8 w-8" />
            </div>
            <span className="text-3xl font-bold tracking-tight">DukaCom</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-bold leading-tight mb-4">
            Rejoignez la marketplace
            <span className="block bg-gradient-to-r from-emerald-300 to-[hsl(var(--whatsapp))] bg-clip-text text-transparent">
              100% comorienne
            </span>
          </h1>

          <p className="text-primary-foreground/70 text-lg leading-relaxed mb-10 max-w-md">
            Que vous soyez acheteur ou vendeur, DukaCom vous connecte au commerce
            local des Comores — directement sur WhatsApp.
          </p>

          {/* Avantages selon le rôle */}
          <div className="space-y-4 max-w-md">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <p className="font-semibold">Acheteurs</p>
                <p className="text-sm text-primary-foreground/60">Parcourez les boutiques, commandez sur WhatsApp, sans inscription.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Store className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <p className="font-semibold">Vendeurs</p>
                <p className="text-sm text-primary-foreground/60">Vitrine en ligne, suivi des ventes, 30 jours d'essai gratuit.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <MessageCircle className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <p className="font-semibold">WhatsApp d'abord</p>
                <p className="text-sm text-primary-foreground/60">Vos clients vous contactent directement — 0% de commission.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Dégradé en bas */}
        <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-primary to-transparent pointer-events-none" />
      </div>

      {/* Panneau droit — formulaire */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 py-12 relative overflow-hidden bg-gradient-to-br from-background via-background to-primary/5">
        {/* Décor */}
        <div className="absolute top-10 right-10 h-32 w-32 rounded-full bg-primary/5 blur-2xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 h-40 w-40 rounded-full bg-[hsl(var(--whatsapp))]/5 blur-3xl pointer-events-none" />

        <div className="w-full max-w-xl relative z-10">
          {/* Logo mobile */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
              <Store className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold text-primary">DukaCom</span>
          </div>

          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold">Créer un compte</h2>
            <p className="text-muted-foreground mt-2">Rejoignez la plateforme DukaCom</p>
          </div>

          {/* Sélection du rôle — cartes améliorées */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <button
              type="button"
              className={cn(
                "group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300",
                role === "visiteur"
                  ? "border-primary bg-primary/5 shadow-lg scale-[1.02]"
                  : "border-muted hover:border-primary/40 hover:bg-primary/5 hover:shadow-md"
              )}
              onClick={() => setRole("visiteur")}
            >
              <div className={cn(
                "h-14 w-14 rounded-2xl flex items-center justify-center transition-all",
                role === "visiteur" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
              )}>
                <User className="h-7 w-7" />
              </div>
              <div className="font-semibold">Je suis un Utilisateur</div>
              <div className="text-xs text-center text-muted-foreground">Pour explorer et acheter des produits locaux</div>
            </button>

            <button
              type="button"
              className={cn(
                "group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300",
                role === "vendeur"
                  ? "border-primary bg-primary/5 shadow-lg scale-[1.02]"
                  : "border-muted hover:border-primary/40 hover:bg-primary/5 hover:shadow-md"
              )}
              onClick={() => setRole("vendeur")}
            >
              <div className={cn(
                "h-14 w-14 rounded-2xl flex items-center justify-center transition-all",
                role === "vendeur" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
              )}>
                <Store className="h-7 w-7" />
              </div>
              <div className="font-semibold">Je suis une Entreprise</div>
              <div className="text-xs text-center text-muted-foreground">Pour publier et vendre mes produits</div>
            </button>
          </div>

          {/* Formulaire (apparaît avec animation) */}
          {role && (
            <form onSubmit={handleSubmit} className="space-y-5 animate-in fade-in zoom-in-95 duration-300">
              <div className="space-y-2">
                <Label htmlFor="nom">Nom complet {role === "vendeur" && "ou Nom du responsable"}</Label>
                <Input
                  id="nom"
                  required
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="h-12 transition-all focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="vous@exemple.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 transition-all focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 transition-all focus:ring-2 focus:ring-primary/20"
                />
                <p className="text-xs text-muted-foreground">Minimum 6 caractères</p>
              </div>
              <Button type="submit" className="w-full h-12 text-base" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                S'inscrire comme {role === "visiteur" ? "Visiteur" : "Vendeur"}
              </Button>
            </form>
          )}

          <div className="mt-8 text-center border-t pt-6">
            <p className="text-sm text-muted-foreground">
              Déjà un compte ?{" "}
              <Link href="/connexion" className="text-primary hover:underline font-medium">
                Se connecter
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
