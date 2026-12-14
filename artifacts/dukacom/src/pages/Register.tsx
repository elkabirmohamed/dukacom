import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Store, User, Loader2, MessageCircle, ShoppingBag } from "lucide-react";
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
      if (role === "vendeur") setLocation("/configuration-entreprise");
      else setLocation("/");
    } catch (err: any) {
      console.error(err);
      toast({ title: "Erreur d'inscription", description: err.message || "Une erreur est survenue.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex relative overflow-hidden">
      {/* Décor global — visible sur TOUS les écrans */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-primary via-primary to-[hsl(217_50%_18%)]" />
      <div className="absolute -top-20 -right-10 h-72 w-72 rounded-full bg-[hsl(var(--whatsapp))] opacity-30 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "4s" }} />
      <div className="absolute top-1/3 -left-16 h-80 w-80 rounded-full bg-emerald-400 opacity-20 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "6s", animationDelay: "1s" }} />
      <div className="absolute -bottom-20 right-1/4 h-64 w-64 rounded-full bg-white opacity-10 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "5s", animationDelay: "2s" }} />

      {/* Contenu */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 py-12">
        <div className="w-full max-w-xl">
          {/* En-tête branding */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-3 mb-4">
              <div className="h-16 w-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-lg">
                <Store className="h-9 w-9 text-white" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-white">DukaCom</h1>
            <p className="text-white/60 mt-1">Rejoignez la marketplace 100% comorienne</p>
          </div>

          {/* Carte en glassmorphism */}
          <div className="rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl border border-white/20 p-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-foreground">Créer un compte</h2>
            </div>

            {/* Sélection du rôle */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <button type="button"
                className={cn("group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300",
                  role === "visiteur" ? "border-primary bg-primary/5 shadow-lg scale-[1.02]" : "border-muted hover:border-primary/40 hover:shadow-md")}
                onClick={() => setRole("visiteur")}>
                <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center transition-all",
                  role === "visiteur" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary")}>
                  <User className="h-7 w-7" />
                </div>
                <div className="font-semibold">Je suis un Utilisateur</div>
                <div className="text-xs text-center text-muted-foreground">Pour explorer et acheter des produits locaux</div>
              </button>
              <button type="button"
                className={cn("group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300",
                  role === "vendeur" ? "border-primary bg-primary/5 shadow-lg scale-[1.02]" : "border-muted hover:border-primary/40 hover:shadow-md")}
                onClick={() => setRole("vendeur")}>
                <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center transition-all",
                  role === "vendeur" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary")}>
                  <Store className="h-7 w-7" />
                </div>
                <div className="font-semibold">Je suis une Entreprise</div>
                <div className="text-xs text-center text-muted-foreground">Pour publier et vendre mes produits</div>
              </button>
            </div>

            {role && (
              <form onSubmit={handleSubmit} className="space-y-5 animate-in fade-in zoom-in-95 duration-300">
                <div className="space-y-2">
                  <Label htmlFor="nom">Nom complet {role === "vendeur" && "ou Nom du responsable"}</Label>
                  <Input id="nom" required value={nom} onChange={(e) => setNom(e.target.value)} className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" placeholder="vous@exemple.com" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Mot de passe</Label>
                  <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" />
                  <p className="text-xs text-muted-foreground">Minimum 6 caractères</p>
                </div>
                <Button type="submit" className="w-full h-12 text-base" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  S'inscrire comme {role === "visiteur" ? "Visiteur" : "Vendeur"}
                </Button>
              </form>
            )}

            <div className="mt-6 text-center border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Déjà un compte ?{" "}
                <Link href="/connexion" className="text-primary hover:underline font-medium">Se connecter</Link>
              </p>
            </div>
          </div>

          {/* Avantages en bas */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="text-center">
              <ShoppingBag className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-xs text-white/60">Acheteurs</p>
            </div>
            <div className="text-center">
              <Store className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-xs text-white/60">Vendeurs</p>
            </div>
            <div className="text-center">
              <MessageCircle className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-xs text-white/60">WhatsApp</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
