import { useEffect, useState } from "react";
import { Download, Image as ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { composerCarteBoutique } from "@/lib/carte-boutique";
import type { EntrepriseDoc } from "@/lib/firestore-helpers";

interface CarteBoutiqueProps {
  entreprise: EntrepriseDoc;
  shopUrl: string;
}

/**
 * « Petit point visible » du tableau de bord vendeur : une carte officielle
 * combinant le logo + nom de DukaCom, le logo + nom du vendeur, le lien de
 * sa vitrine et son QR code, dans une seule image téléchargeable (PNG).
 */
export default function CarteBoutique({ entreprise, shopUrl }: CarteBoutiqueProps) {
  const { toast } = useToast();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(true);

  // Génère l'aperçu au chargement (et si le lien / logo change)
  useEffect(() => {
    let actif = true;
    let urlObjet: string | null = null;
    setGenerating(true);

    composerCarteBoutique({
      shopName: entreprise.nom_entreprise,
      shopUrl,
      logoUrl: entreprise.logo_url,
      ville: entreprise.ville,
      categorie: entreprise.categorie,
    }).then((resultat) => {
      if (!actif) return;
      if (resultat) {
        urlObjet = URL.createObjectURL(resultat);
        setBlob(resultat);
        setPreviewUrl(urlObjet);
      }
      setGenerating(false);
    });

    return () => {
      actif = false;
      if (urlObjet) URL.revokeObjectURL(urlObjet);
    };
  }, [entreprise.nom_entreprise, entreprise.logo_url, entreprise.ville, entreprise.categorie, shopUrl]);

  const handleDownload = () => {
    if (!blob) return;
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = entreprise.nom_entreprise.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "boutique";
      a.href = url;
      a.download = `carte-boutique-${slug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Carte téléchargée", description: "Partagez-la sur WhatsApp, imprimez-la ou affichez-la en boutique." });
    } catch {
      toast({ title: "Téléchargement impossible", description: "Vérifiez votre connexion.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-primary" />
          <CardTitle>Carte officielle de votre boutique</CardTitle>
        </div>
        <CardDescription>
          Une image prête à partager : logo et nom DukaCom, votre logo et votre
          nom, le lien de votre vitrine et son QR code — le tout combiné.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-center">
          <div className="relative w-full max-w-md rounded-lg border bg-white">
            {generating && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 rounded-lg">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Carte officielle de la boutique ${entreprise.nom_entreprise}`}
                className="w-full h-auto rounded-lg"
              />
            ) : (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">
                {generating ? "Génération de la carte…" : "Aperçu indisponible"}
              </div>
            )}
          </div>
        </div>
        <Button onClick={handleDownload} disabled={!blob || generating} className="w-full sm:w-auto">
          {generating ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          Télécharger l'image
        </Button>
        <p className="text-xs text-muted-foreground">
          Astuce : envoyez-la en statut WhatsApp, collez-la près de votre caisse
          ou ajoutez-la à votre profil — vos clients scannent le QR et tombent
          directement sur votre vitrine.
        </p>
      </CardContent>
    </Card>
  );
}
