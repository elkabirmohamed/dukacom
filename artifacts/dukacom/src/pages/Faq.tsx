import { Link } from "wouter";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const FAQ_ITEMS: Array<{ q: string; r: string }> = [
  {
    q: "Est-ce que DukaCom prend une commission sur mes ventes ?",
    r: "Non. DukaCom ne prend aucune commission. Le prix affiché sur le site est celui que vous encaissez intégralement. L'abonnement mensuel (5 000 KMF après l'essai de 30 jours) est le seul coût, quel que soit votre volume de ventes.",
  },
  {
    q: "Comment un client passe-t-il commande ?",
    r: "Le client clique sur « Commander » ou « Ajouter au panier » sur votre vitrine. WhatsApp s'ouvre automatiquement avec un message pré-rempli contenant le(s) produit(s) choisi(s) et le total. Vous recevez le message directement sur votre numéro WhatsApp habituel.",
  },
  {
    q: "Dois-je installer une application ?",
    r: "Non. DukaCom fonctionne dans le navigateur du téléphone (Chrome, Safari). Les acheteurs n'ont rien à installer — ils utilisent WhatsApp qu'ils connaissent déjà. Les vendeurs accèdent à leur tableau de bord via le navigateur. Vous pouvez toutefois « Ajouter à l'écran d'accueil » pour une expérience type application.",
  },
  {
    q: "Que se passe-t-il à la fin de l'essai gratuit de 30 jours ?",
    r: "Votre boutique est automatiquement suspendue : elle n'est plus visible publiquement et vos produits n'apparaissent plus dans les recherches. Pour la réactiver, payez l'abonnement mensuel (5 000 KMF par MVola) et soumettez le reçu dans votre tableau de bord. Un administrateur valide l'activation sous 24 h.",
  },
  {
    q: "Comment sont gérés les paiements ?",
    r: "DukaCom ne traite aucun paiement en ligne. Les acheteurs paient directement le vendeur à la livraison (espèces) ou par MVola, selon ce que vous convenez sur WhatsApp. L'abonnement DukaCom lui-même se règle par MVola.",
  },
  {
    q: "Comment ajouter ou modifier mes produits ?",
    r: "Dans votre tableau de bord, onglet « Mes Produits », cliquez sur « Ajouter un produit » ou « Modifier ». Renseignez le nom, le prix en KMF, la catégorie, la quantité en stock, une photo (et jusqu'à 5 photos supplémentaires pour la galerie). Les modifications sont visibles immédiatement sur votre vitrine.",
  },
  {
    q: "Comment fonctionne le suivi des stocks ?",
    r: "Dans l'onglet « Gestion des stocks », chaque produit affiche sa quantité. Quand le stock atteint 0, un badge rouge « RUPTURE » apparaît. En dessous de 5, un badge orange « STOCK FAIBLE ». Utilisez les boutons + et - pour ajuster les quantités en un clic. Quand vous enregistrez une vente, le stock se décrémente automatiquement.",
  },
  {
    q: "Comment obtenir le badge « Vérifiée » ?",
    r: "Le badge « Vérifiée » est attribué par l'équipe DukaCom aux boutiques dont l'identité et l'activité sont confirmées. Pour en faire la demande, contactez l'équipe via WhatsApp en indiquant le nom de votre boutique.",
  },
  {
    q: "Mes données sont-elles en sécurité ?",
    r: "Vos données sont stockées sur Firebase (Google Cloud) et les images sur Cloudinary. Elles ne sont jamais vendues à des tiers. Vous pouvez demander la suppression de votre compte et de toutes vos données à tout moment. Consultez notre politique de confidentialité pour en savoir plus.",
  },
  {
    q: "Puis-je imprimer mon catalogue ?",
    r: "Oui. Sur votre page boutique, cliquez sur « Catalogue imprimable ». Une version optimisée pour l'impression s'ouvre (logo, produits, prix, coordonnées). Cliquez sur « Imprimer le catalogue » pour l'imprimer ou l'enregistrer en PDF.",
  },
];

export default function Faq() {
  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <Button variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/"><ArrowLeft className="w-4 h-4 mr-2" />Retour à l'accueil</Link>
        </Button>
        <Card>
          <CardContent className="p-6 md:p-10 space-y-6">
            <div className="flex items-center gap-3">
              <HelpCircle className="h-7 w-7 text-primary" />
              <h1 className="text-2xl md:text-3xl font-bold">Foire Aux Questions</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Les réponses aux questions les plus fréquentes. Si vous ne trouvez pas votre réponse,
              contactez l'équipe DukaCom via WhatsApp.
            </p>
            <div className="space-y-4">
              {FAQ_ITEMS.map((item, i) => (
                <details key={i} className="group rounded-lg border p-4">
                  <summary className="cursor-pointer font-medium text-sm flex items-start justify-between gap-3 list-none">
                    {item.q}
                    <span className="text-muted-foreground group-open:rotate-180 transition-transform shrink-0">▼</span>
                  </summary>
                  <p className="text-sm text-muted-foreground leading-relaxed mt-3">{item.r}</p>
                </details>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
