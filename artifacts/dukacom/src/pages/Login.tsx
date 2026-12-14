import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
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
      toast({ title: "Demande envoyée", description: "Si un compte correspond, un lien a été envoyé." });
    } catch (err) {
      console.error(err);
      toast({ title: "Envoi impossible", description: "Vérifiez l'adresse e-mail.", variant: "destructive" });
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex relative overflow-hidden">
      {/* Décor global — visible sur TOUS les écrans */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-primary via-primary to-[hsl(217_50%_18%)]" />
      {/* Cercles lumineux animés */}
      <div className="absolute -top-20 -left-10 h-72 w-72 rounded-full bg-[hsl(var(--whatsapp))] opacity-30 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "4s" }} />
      <div className="absolute top-1/4 -right-16 h-80 w-80 rounded-full bg-emerald-400 opacity-20 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "6s", animationDelay: "1s" }} />
      <div className="absolute -bottom-20 left-1/4 h-64 w-64 rounded-full bg-white opacity-10 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "5s", animationDelay: "2s" }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-[hsl(var(--whatsapp))] opacity-10 blur-3xl animate-pulse pointer-events-none" style={{ animationDuration: "7s", animationDelay: "3s" }} />

      {/* Contenu — centré sur fond glassmorphism */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          {/* En-tête branding */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-3 mb-4">
              <div className="h-16 w-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-lg">
                <Store className="h-9 w-9 text-white" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-white">DukaCom</h1>
            <p className="text-white/60 mt-1">Le commerce des Comores, à portée de WhatsApp</p>
          </div>

          {/* Carte formulaire en glassmorphism */}
          <div className="rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl border border-white/20 p-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-foreground">Bon retour !</h2>
              <p className="text-muted-foreground mt-1 text-sm">Connectez-vous à votre espace</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="vous@exemple.com" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12" />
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
                <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" />
              </div>
              <Button type="submit" className="w-full h-12 text-base" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Se connecter
              </Button>
            </form>

            <div className="mt-6 text-center border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Pas encore de compte ?{" "}
                <Link href="/inscription" className="text-primary hover:underline font-medium">S'inscrire</Link>
              </p>
            </div>
          </div>

          {/* Stats en bas */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="text-center">
              <TrendingUp className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-lg font-bold text-white">100%</p>
              <p className="text-xs text-white/50">Comorien</p>
            </div>
            <div className="text-center">
              <MessageCircle className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-lg font-bold text-white">0%</p>
              <p className="text-xs text-white/50">Commission</p>
            </div>
            <div className="text-center">
              <Sparkles className="h-5 w-5 text-emerald-300 mx-auto mb-1" />
              <p className="text-lg font-bold text-white">30j</p>
              <p className="text-xs text-white/50">Essai gratuit</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
