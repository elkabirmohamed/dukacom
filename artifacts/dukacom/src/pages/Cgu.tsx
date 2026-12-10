import { Link } from "wouter";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Cgu() {
  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Button variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/"><ArrowLeft className="w-4 h-4 mr-2" />Retour à l'accueil</Link>
        </Button>
        <Card>
          <CardContent className="p-6 md:p-10 space-y-6">
            <div className="flex items-center gap-3">
              <FileText className="h-7 w-7 text-primary" />
              <h1 className="text-2xl md:text-3xl font-bold">Conditions Générales d'Utilisation</h1>
            </div>
            <p className="text-sm text-muted-foreground">Dernière mise à jour : décembre 2026</p>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">1. Objet</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Les présentes Conditions Générales d'Utilisation (« CGU ») définissent les modalités d'utilisation
                de la plateforme DukaCom (accessible à l'adresse dukacom.vercel.app), éditée pour mettre en relation
                des commerçants établis aux Comores et des acheteurs. En accédant au site, vous acceptez sans
                réserve les présentes CGU.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">2. Rôle de DukaCom</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                DukaCom est une plateforme de mise en relation. Elle ne vend pas de produits et n'est pas partie
                au contrat de vente conclu entre l'acheteur et le vendeur. Les produits présentés sur le site le
                sont à titre informatif. La commande, le paiement et la livraison s'effectuent directement entre
                l'acheteur et le vendeur, généralement via WhatsApp.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">3. Inscription des vendeurs</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                L'inscription en tant que vendeur est ouverte aux commerçants exerçant aux Comores. Le vendeur
                s'engage à fournir des informations exactes (nom de la boutique, ville, numéro WhatsApp) et à
                maintenir son catalogue à jour. Le vendeur conserve la responsabilité légale de ses produits
                (conformité, sécurité, prix affiché).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">4. Abonnement</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Le vendeur bénéficie d'une période d'essai gratuite de 30 jours à compter de l'inscription.
                À l'issue de cet essai, un abonnement mensuel de 5 000 KMF est dû, payable par MVola au numéro
                indiqué sur le tableau de bord. Le non-paiement entraîne la suspension automatique de l'affichage
                public de la boutique et de ses produits. DukaCom ne prélève aucune commission sur les ventes
                réalisées entre l'acheteur et le vendeur.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">5. Responsabilités</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                DukaCom ne saurait être tenu responsable des litiges entre acheteurs et vendeurs (non-livraison,
                produit non conforme, défaut). Les réclamations doivent être adressées directement au vendeur.
                DukaCom se réserve le droit de suspendre ou supprimer toute boutique dont le contenu serait
                illégal, frauduleux ou contraire aux présentes CGU.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">6. Propriété intellectuelle</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Les marques, logos et visuels présents sur DukaCom appartiennent à leurs propriétaires respectifs.
                Le vendeur conserve la propriété des photos et descriptions qu'il publie. Il garantit disposer des
                droits nécessaires sur les éléments qu'il met en ligne.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">7. Contact</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Pour toute question relative aux présentes CGU, contactez l'équipe DukaCom via WhatsApp ou par
                e-mail à l'adresse indiquée au bas du site.
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
