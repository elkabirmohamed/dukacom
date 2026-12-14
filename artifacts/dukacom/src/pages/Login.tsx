import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Store, MessageCircle, Sparkles, TrendingUp } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const { login, requestPasswordReset } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await login(email, password);
      setLocation("/");
    } catch (err: any) {
      console.error(err);
      toast({ title: "Erreur de connexion", description: "Email ou mot de passe incorrect.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingReset(true);
    try {
      await requestPasswordReset(resetEmail.trim());
      setEmail(resetEmail.trim());
      setIsResetDialogOpen(false);
      toast({ title: "Demande envoyée", description: "Si un compte correspond, un lien de réinitialisation a été envoyé." });
    } catch (err) {
      console.error(err);
      toast({ title: "Envoi impossible", description: "Vérifiez l'adresse e-mail.", variant: "destructive" });
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex">
      {/* Panneau gauche — branding animé (caché sur mobile) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-primary">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-20 -left-20 h-80 w-80 rounded-full bg-[hsl(var(--whatsapp))] opacity-20 blur-3xl animate-pulse" style={{ animationDuration: "4s" }} />
          <div className="absolute top-1/3 -right-16 h-72 w-72 rounded-full bg-white opacity-10 blur-3xl animate-pulse" style={{ animationDuration: "6s", animationDelay: "1s" }} />
          <div className="absolute -bottom-20 left-1/4 h-64 w-64 rounded-full bg-emerald-400 opacity-15 blur-3xl animate-pulse" style={{ animationDuration: "5s", animationDelay: "2s" }} />
        </div>
        <div className="relative z-10 flex flex-col justify-center px-12 xl:px-16 text-primary-foreground">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-14 w-14 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center border border-white/20">
              <Store className="h-8 w-8" />
            </div>
            <span className="text-3xl font-bold tracking-tight">DukaCom</span>
          </div>
          <h1 className="text-4xl xl:text-5xl font-bold leading-tight mb-4">
            Le commerce des Comores,
            <span className="block bg-gradient-to-r from-emerald-300 to-[hsl(var(--whatsapp))] bg-clip-text text-transparent">
              à portée de WhatsApp
            </span>
          </h1>
          <p className="text-primary-foreground/70 text-lg leading-relaxed mb-10 max-w-md">
            Connectez-vous pour accéder à votre tableau de bord, gérer vos produits
            et recevoir vos commandes.
          </p>
          <div className="grid grid-cols-3 gap-6 max-w-md">
            <div className="space-y-1">
              <TrendingUp className="h-6 w-6 text-emerald-300" />
              <p className="text-2xl font-bold">100%</p>
              <p className="text-xs text-primary-foreground/60">Comorien</p>
            </div>
            <div className="space-y-1">
              <MessageCircle className="h-6 w-6 text-emerald-300" />
              <p className="text-2xl font-bold">0%</p>
              <p className="text-xs text-primary-foreground/60">Commission</p>
            </div>
            <div className="space-y-1">
              <Sparkles className="h-6 w-6 text-emerald-300" />
              <p className="text-2xl font-bold">30j</p>
              <p className="text-xs text-primary-foreground/60">Essai gratuit</p>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-primary to-transparent pointer-events-none" />
      </div>

      {/* Panneau droit — formulaire */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 relative overflow-hidden bg-gradient-to-br from-background via-background to-primary/5">
        <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-primary/5 blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 h-32 w-32 rounded-full bg-[hsl(var(--whatsapp))]/5 blur-2xl pointer-events-none" />
        <div className="w-full max-w-md relative z-10">
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
              <Store className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold text-primary">DukaCom</span>
          </div>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold">Bon retour !</h2>
            <p className="text-muted-foreground mt-2">Connectez-vous pour accéder à votre espace</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="vous@exemple.com" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 transition-all focus:ring-2 focus:ring-primary/20" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Dialog open={isResetDialogOpen} onOpenChange={(open) => { setIsResetDialogOpen(open); if (open) setResetEmail(email); }}>
                  <DialogTrigger asChild>
                    <button type="button" className="text-sm text-primary hover:underline">Mot de passe oublié ?</button>
                  </DialogTrigger>
                  <DialogContent>
                    <form onSubmit={handlePasswordReset} className="space-y-5">
                      <DialogHeader>
                        <DialogTitle>Réinitialiser votre mot de passe</DialogTitle>
                        <DialogDescription>Saisissez l'adresse e-mail associée à votre compte.</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2">
                        <Label htmlFor="reset-email">Adresse e-mail</Label>
                        <Input id="reset-email" type="email" autoComplete="email" placeholder="vous@exemple.com" required value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} />
                      </div>
                      <DialogFooter>
                        <Button type="submit" disabled={isSendingReset}>
                          {isSendingReset && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Envoyer le lien
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
              <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 transition-all focus:ring-2 focus:ring-primary/20" />
            </div>
            <Button type="submit" className="w-full h-12 text-base" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Se connecter
            </Button>
          </form>
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground">
              Pas encore de compte ?{" "}
              <Link href="/inscription" className="text-primary hover:underline font-medium">S'inscrire</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
