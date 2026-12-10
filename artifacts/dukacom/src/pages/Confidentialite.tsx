import { Link } from "wouter";
import { ArrowLeft, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function Confidentialite() {
  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Button variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/"><ArrowLeft className="w-4 h-4 mr-2" />Retour à l'accueil</Link>
        </Button>
        <Card>
          <CardContent className="p-6 md:p-10 space-y-6">
            <div className="flex items-center gap-3">
              <Shield className="h-7 w-7 text-primary" />
              <h1 className="text-2xl md:text-3xl font-bold">Politique de confidentialité</h1>
            </div>
            <p className="text-sm text-muted-foreground">Dernière mise à jour : décembre 2026</p>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">1. Données collectées</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                DukaCom collecte les données suivantes : pour les vendeurs, le nom de la boutique, la ville,
                l'adresse, le numéro WhatsApp, l'e-mail de contact, le logo et les informations produit ; pour
                les acheteurs, les favoris sont stockés localement sur leur appareil (aucune donnée acheteur
                n'est collectée côté serveur). Les avis laissés sur les boutiques (note, commentaire, nom
                facultatif) sont publics.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">2. Hébergement et stockage</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Les données sont stockées sur Firebase (Google Cloud) et les images sur Cloudinary. Les données
                de navigation et les journaux techniques peuvent être conservés par l'hébergeur Vercel à des fins
                de sécurité et de performance.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">3. Finalités</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Les données vendeur servent à afficher publiquement la boutique et ses produits, à permettre la
                mise en relation avec les acheteurs via WhatsApp, à gérer l'abonnement et à envoyer les reçus de
                paiement par e-mail. Les données ne sont jamais vendues à des tiers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">4. Droits des utilisateurs</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Conformément à la loi n°2014-007 relative à la protection des données à caractère personnel aux
                Comores, chaque vendeur dispose d'un droit d'accès, de rectification et de suppression de ses
                données. Pour exercer ce droit, contactez l'équipe DukaCom. La suppression d'une boutique
                entraîne la suppression de ses produits et avis associés.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">5. Cookies</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                DukaCom utilise un stockage local (localStorage) pour mémoriser le thème d'affichage (clair/sombre)
                et les produits favoris. Aucun cookie publicitaire ou de pistage tiers n'est utilisé.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold">6. Contact</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Pour toute question relative à vos données personnelles, contactez l'équipe DukaCom via WhatsApp
                ou par e-mail à l'adresse indiquée au bas du site.
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
