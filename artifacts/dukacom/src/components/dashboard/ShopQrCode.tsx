import { useState } from "react";
import { Download, QrCode, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

interface ShopQrCodeProps {
  shopUrl: string;
  shopName: string;
}

/**
 * Affiche un QR code pointant vers la vitrine publique de la boutique,
 * généré via l'API publique api.qrserver.com (aucune dépendance npm).
 * Le vendeur peut l'imprimer / l'afficher en boutique pour que les
 * clients ouvrent sa vitrine en le scannant.
 */
export default function ShopQrCode({ shopUrl, shopName }: ShopQrCodeProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=8&data=${encodeURIComponent(shopUrl)}`;

  const handleDownload = async () => {
    try {
      const res = await fetch(qrSrc);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-${shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "QR téléchargé", description: "Imprimez-le et affichez-le en boutique." });
    } catch {
      toast({ title: "Téléchargement impossible", description: "Vérifiez votre connexion.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-primary" />
          <CardTitle>QR code de votre vitrine</CardTitle>
        </div>
        <CardDescription>
          Affichez ce QR code en boutique : vos clients le scannent et ouvrent
          votre vitrine sur leur téléphone.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative h-40 w-40 shrink-0 rounded-lg border bg-white p-2">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          <img
            src={qrSrc}
            alt={`QR code vers ${shopUrl}`}
            className="h-full w-full object-contain"
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              toast({ title: "QR indisponible", description: "Réessayez dans un instant.", variant: "destructive" });
            }}
          />
        </div>
        <div className="space-y-3 flex-1 min-w-0 w-full">
          <div className="rounded-lg bg-muted px-3 py-2 text-xs break-all text-muted-foreground">
            {shopUrl}
          </div>
          <Button onClick={handleDownload} className="w-full sm:w-auto">
            <Download className="w-4 h-4 mr-2" />
            Télécharger le QR code
          </Button>
          <p className="text-xs text-muted-foreground">
            Astuce : imprimez-le en grand format et collez-le près de la caisse
            ou sur le sac de vos clients.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
