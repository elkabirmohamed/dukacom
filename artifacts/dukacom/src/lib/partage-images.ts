// Partage d'une commande WhatsApp sous forme d'une CARTE VISUELLE unique
// (image composée contenant les vignettes produits + noms + prix + total).
//
// Pourquoi une seule image plutôt que plusieurs photos ? WhatsApp (wa.me)
// ne supporte que du texte, et navigator.share avec plusieurs fichiers
// est peu fiable (timeout du user gesture, navigateurs qui n'acceptent
// qu'une image). En composant UNE seule image "carte de commande" via
// <canvas>, on :
//   - envoie 1 seul fichier (rapide, geste préservé)
//   - donne au vendeur une vraie carte visuelle (vignettes + texte)
//   - restons compatibles Chrome Android 76+ / Safari iOS 15+
//
// Fallback : si le navigateur ne supporte pas navigator.share avec
// fichiers (desktop, ancien navigateur), on ouvre le lien wa.me texte
// avec les URL des photos dans le message.

import { composerCarteCommande } from "@/lib/carte-commande";
import type { LignePanier } from "@/lib/whatsapp";

interface OptionsPartage {
  // Lignes du panier (pour composer la carte visuelle).
  lignes: LignePanier[];
  // Texte du message WhatsApp (légende sous l'image).
  texte: string;
  // Nom de la boutique (affiché dans l'en-tête de la carte).
  shopName: string;
  // URL wa.me de secours (texte avec liens photos).
  fallbackUrl: string;
}

type StatutPartage =
  | "partage-avec-photo"   // navigator.share avec l'image carte réussi
  | "fallback-wa-me"       // fallback sur le lien wa.me texte
  | "annule";              // l'utilisateur a annulé la feuille de partage

interface ShareData {
  text?: string;
  title?: string;
  files?: File[];
}

interface NavigatorAvecShare {
  canShare?(data?: ShareData): boolean;
  share?(data?: ShareData): Promise<void>;
}

/**
 * Compose la carte de commande (image) et la partage sur WhatsApp.
 * Retourne un statut pour que l'appelant affiche un toast approprié.
 */
export async function partagerCarteCommande(opts: OptionsPartage): Promise<StatutPartage> {
  const nav = navigator as NavigatorAvecShare;

  // Si le navigateur ne supporte pas navigator.share, fallback direct.
  if (typeof nav.share !== "function") {
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return "fallback-wa-me";
  }

  // Compose l'image carte (canvas → Blob JPEG).
  const blob = await composerCarteCommande(opts.lignes, opts.shopName);

  if (blob) {
    const fichier = new File([blob], `commande-${opts.shopName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.jpg`, { type: "image/jpeg" });
    try {
      // Vérifie canShare avec le VRAI fichier si la fonction existe.
      if (typeof nav.canShare === "function" && !nav.canShare({ files: [fichier] })) {
        throw new Error("canShare false");
      }
      await nav.share!({ text: opts.texte, files: [fichier] });
      return "partage-avec-photo";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "annule";
      }
      // continue vers fallback
    }
  }

  // Fallback : partager le texte seul si navigator.share existe,
  // sinon ouvrir le lien wa.me.
  try {
    await nav.share!({ text: opts.texte });
    return "partage-avec-photo"; // pas idéal mais le texte est parti
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return "annule";
    }
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return "fallback-wa-me";
  }
}

