import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { Loader2, MessageCircle, Printer, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  EntrepriseDoc,
  ProduitDoc,
  getEntreprise,
  getPublicProductsForEntreprise,
  isEntrepriseSubscriptionActive,
} from "@/lib/firestore-helpers";
import { DUKACOM_SITE_URL } from "@/lib/whatsapp";

const KMF = (n: number) => n.toLocaleString("fr-FR");

export default function CataloguePrint() {
  const [, params] = useRoute("/boutique/:id/catalogue");
  const { toast } = useToast();
  const [entreprise, setEntreprise] = useState<EntrepriseDoc | null>(null);
  const [produits, setProduits] = useState<ProduitDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!params?.id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      try {
        const ent = await getEntreprise(params.id);
        if (!ent) {
          if (!cancelled) setNotFound(true);
          return;
        }
        const prods = await getPublicProductsForEntreprise(ent);
        if (!cancelled) {
          setEntreprise(ent);
          setProduits(prods);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          toast({ title: "Erreur", description: "Impossible de charger le catalogue.", variant: "destructive" });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [params?.id, toast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !entreprise) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <Store className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-2xl font-bold mb-2">Boutique introuvable</h1>
        <Button asChild className="mt-4"><a href="/">Retour à l'accueil</a></Button>
      </div>
    );
  }

  const shopUrl = `${DUKACOM_SITE_URL}/boutique/${encodeURIComponent(entreprise.id_entreprise!)}`;
  const whatsappUrl = `https://wa.me/${entreprise.whatsapp_num.replace(/[^0-9]/g, "")}`;
  const today = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });

  return (
    <div className="catalogue-print min-h-screen bg-white text-black">
      {/* Barre d'actions (masquée à l'impression) */}
      <div className="no-print sticky top-0 z-10 border-b bg-background/95 backdrop-blur py-3 print:hidden">
        <div className="container mx-auto px-4 flex items-center justify-between gap-4">
          <a href={`/boutique/${entreprise.id_entreprise}`} className="text-sm text-muted-foreground hover:text-foreground">
            ← Retour à la boutique
          </a>
          <Button onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-2" />
            Imprimer le catalogue
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* En-tête du catalogue */}
        <header className="border-b-2 border-black pb-4 mb-6">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div className="flex items-center gap-4">
              {entreprise.logo_url && (
                <img src={entreprise.logo_url} alt={entreprise.nom_entreprise} className="h-20 w-20 rounded-lg object-cover border" />
              )}
              <div>
                <h1 className="text-3xl font-bold leading-tight">{entreprise.nom_entreprise}</h1>
                <p className="text-sm mt-1">{entreprise.ville}{entreprise.adresse ? ` · ${entreprise.adresse}` : ""}</p>
                {entreprise.categorie && <p className="text-xs text-gray-600 mt-0.5">{entreprise.categorie}</p>}
              </div>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold text-lg">Catalogue produits</p>
              <p className="text-gray-600">{produits.length} produit{produits.length === 1 ? "" : "s"}</p>
              <p className="text-gray-600">{today}</p>
            </div>
          </div>
          {entreprise.description && (
            <p className="text-sm mt-3 text-gray-700 max-w-2xl">{entreprise.description}</p>
          )}
          <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-sm">
            <span>WhatsApp : <strong>{entreprise.whatsapp_num}</strong></span>
            {entreprise.email_contact && <span>Email : {entreprise.email_contact}</span>}
            <span>Boutique en ligne : {shopUrl}</span>
          </div>
        </header>

        {/* Grille produits */}
        {produits.length === 0 ? (
          <p className="text-center py-16 text-gray-500">Aucun produit à afficher dans le catalogue.</p>
        ) : (
          <div className="catalogue-grid grid grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3">
            {produits.map((p, i) => (
              <article key={p.id_produit} className="border rounded-lg overflow-hidden break-inside-avoid">
                <div className="aspect-square bg-gray-100">
                  <img src={p.image_url} alt={p.titre} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <div className="p-3">
                  <h3 className="font-semibold text-sm leading-tight line-clamp-2">{p.titre}</h3>
                  {p.categorie && <p className="text-xs text-gray-500 mt-0.5">{p.categorie}</p>}
                  <p className="font-bold text-base mt-1">{KMF(p.prix_kmf)} KMF</p>
                  {p.description && (
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2">{p.description}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pied de page */}
        <footer className="border-t border-gray-300 mt-8 pt-4 text-center text-xs text-gray-500">
          <p>Catalogue généré le {today} · {produits.length} produit{produits.length === 1 ? "" : "s"} · {entreprise.nom_entreprise}</p>
          <p className="mt-1">Commandez sur WhatsApp : {entreprise.whatsapp_num} · Boutique en ligne : {shopUrl}</p>
          <a href={whatsappUrl} className="no-print inline-flex items-center gap-1 mt-2 text-sm text-[hsl(var(--whatsapp))] font-medium">
            <MessageCircle className="w-4 h-4" />
            Commander sur WhatsApp
          </a>
        </footer>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .catalogue-print { font-size: 11pt; }
          .catalogue-grid { gap: 8pt !important; }
          article { break-inside: avoid; page-break-inside: avoid; }
          @page { margin: 1.5cm; }
        }
      `}</style>
    </div>
  );
}
