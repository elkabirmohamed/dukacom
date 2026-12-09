import { useState } from "react";
import { Copy, Check, Facebook, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface ShareButtonsProps {
  url: string;
  title?: string;
  className?: string;
}

/**
 * Boutons de partage social pour une page produit ou boutique.
 * - WhatsApp : ouvre wa.me avec le titre + l'URL.
 * - Facebook : ouvre le sharer Facebook.
 * - Copier le lien.
 */
export default function ShareButtons({ url, title, className }: ShareButtonsProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const safeTitle = title || "Découvrez ceci sur DukaCom";
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(safeTitle);

  const shareWhatsApp = () => {
    window.open(
      `https://wa.me/?text=${encodedTitle}%0A${encodedUrl}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const shareFacebook = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast({ title: "Lien copié", description: "Le lien est dans le presse-papiers." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copie impossible", description: "Autorisez l'accès au presse-papiers.", variant: "destructive" });
    }
  };

  return (
    <div className={`flex items-center gap-2 ${className || ""}`}>
      <span className="text-sm text-muted-foreground flex items-center gap-1.5">
        <Share2 className="w-4 h-4" />
        Partager
      </span>
      <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Partager sur WhatsApp" onClick={shareWhatsApp}>
        <MessageCircle className="h-4 w-4 text-[hsl(var(--whatsapp))]" />
      </Button>
      <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Partager sur Facebook" onClick={shareFacebook}>
        <Facebook className="h-4 w-4 text-blue-600" />
      </Button>
      <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Copier le lien" onClick={copyLink}>
        {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
}
