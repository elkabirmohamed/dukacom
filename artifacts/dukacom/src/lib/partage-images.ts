// Envoie une commande sur WhatsApp SANS feuille de partage :
//   1. compose la carte visuelle (canvas → image)
//   2. copie l'image dans le presse-papiers
//   3. ouvre DIRECTEMENT le WhatsApp du vendeur (wa.me) avec le texte
//   4. l'acheteur fait un appui long → Coller dans la conversation
//
// Avantage : ouverture directe du bon WhatsApp (pas de sélection d'app),
// et la carte visuelle est dans le presse-papiers prête à coller.
//
// Fallback : si le presse-papiers ne supporte pas les images (navigateur
// ancien / desktop), on ouvre quand même le WhatsApp du vendeur avec le
// texte + les liens des photos dans le message.

import { composerCarteCommande } from "@/lib/carte-commande";
import type { LignePanier } from "@/lib/whatsapp";

// Déclaration minimale pour ClipboardItem (présente dans les TS lib récents).
interface ClipboardItemCtor {
  new (data: Record<string, Blob>): ClipboardItemLike;
}
interface ClipboardItemLike {
  types: readonly string[];
}
interface NavigatorAvecClipboard {
  clipboard?: {
    write?: (data: ClipboardItemLike[]) => Promise<void>;
  };
}

interface OptionsCommande {
  lignes: LignePanier[];
  texte: string;
  shopName: string;
  fallbackUrl: string;
}

type StatutCommande =
  | "ok-avec-image"    // WhatsApp ouvert + image copiée dans le presse-papiers
  | "ok-texte-seul"    // WhatsApp ouvert sans image (presse-papiers non supporté)
  | "erreur";

/**
 * Ouvre directement le WhatsApp du vendeur (fallbackUrl = wa.me) et
 * copie la carte visuelle dans le presse-papiers si possible.
 */
export async function commanderSurWhatsApp(opts: OptionsCommande): Promise<StatutCommande> {
  const nav = navigator as NavigatorAvecClipboard;
  const ClipboardItemCtor = (window as unknown as { ClipboardItem?: ClipboardItemCtor }).ClipboardItem;

  // Tente de composer la carte + la copier dans le presse-papiers AVANT
  // d'ouvrir WhatsApp (sinon le focus change et clipboard.write peut
  // échouer sur certains navigateurs).
  let imageCopiee = false;
  if (ClipboardItemCtor && nav.clipboard?.write) {
    try {
      const blob = await composerCarteCommande(opts.lignes, opts.shopName);
      if (blob) {
        // PNG pour la qualité du texte ; JPEG aussi accepté par clipboard.
        const item = new ClipboardItemCtor({ [blob.type]: blob });
        await nav.clipboard.write([item]);
        imageCopiee = true;
      }
    } catch {
      // Presse-papiers non supporté ou refusé — on continue sans image.
    }
  }

  // Ouvre DIRECTEMENT le WhatsApp du vendeur (pas de feuille de partage).
  window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");

  return imageCopiee ? "ok-avec-image" : "ok-texte-seul";
}
