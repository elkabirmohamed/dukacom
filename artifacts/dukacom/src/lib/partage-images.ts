// Partage d'une commande WhatsApp avec les VRAIES photos des produits
// attachées (pas seulement des liens), via l'API Web Share du navigateur.
//
// Limitation de WhatsApp : les liens wa.me/?text=... ne supportent que du
// texte — impossible d'y attacher des images. Pour envoyer de vraies photos,
// on utilise navigator.share({ files }) qui ouvre la feuille de partage
// native du téléphone (WhatsApp, Telegram...) avec les images jointes.
//
// Compatibilité :
//   - Chrome Android (mobile) : navigator.share + files OK
//   - Safari iOS 15+ : navigator.share + files OK
//   - Navigateurs desktop / anciens : non supporté → fallback wa.me texte
//
// Fallback : si le partage avec fichiers échoue (CORS, navigateur, etc.),
// on ouvre le lien wa.me classique avec les URL des photos dans le texte.

interface ImageAPartager {
  url: string;
  nom: string;
}

interface OptionsPartage {
  // Texte du message WhatsApp (sans les liens de photos — elles sont jointes).
  texte: string;
  // Images à attacher (URL distantes, ex: Cloudinary).
  images: ImageAPartager[];
  // URL wa.me de secours si le partage avec fichiers n'est pas supporté
  // (doit déjà contenir les liens des photos dans le texte).
  fallbackUrl: string;
}

// Déclarations minimales pour navigator.share / canShare avec fichiers
// (présentes dans les TS lib récents, mais on assure le coup).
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
 * Tente de partager la commande avec les photos réellement attachées.
 * Renvoie true si le partage natif a été utilisé, false si on est tombé
 * sur le fallback wa.me.
 */
export async function partagerAvecPhotos(opts: OptionsPartage): Promise<boolean> {
  const nav = navigator as NavigatorAvecShare;

  // Vérifie que le navigateur supporte le partage avec fichiers.
  const supporteFichiers =
    typeof nav.canShare === "function" &&
    typeof nav.share === "function" &&
    nav.canShare({ files: [] });

  if (!supporteFichiers) {
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return false;
  }

  // Télécharge les images (Blob) — limité à 6 pour éviter un délai trop long.
  // Les images Cloudinary supportent CORS, donc fetch + blob() fonctionne.
  const images = opts.images.slice(0, 6);
  const fichiers: File[] = [];
  for (const img of images) {
    try {
      const res = await fetch(img.url, { mode: "cors" });
      if (!res.ok) continue;
      const blob = await res.blob();
      // Devine l'extension depuis le type MIME.
      const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
      const nomFichier = `${img.nom.replace(/[^a-z0-9-]+/gi, "-").toLowerCase() || "produit"}.${ext}`;
      fichiers.push(new File([blob], nomFichier, { type: blob.type || "image/jpeg" }));
    } catch {
      // CORS ou réseau : on ignore cette image, on continue.
    }
  }

  // Si aucune image n'a pu être téléchargée, on fallback sur le texte.
  if (fichiers.length === 0) {
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return false;
  }

  try {
    await nav.share!({ text: opts.texte, files: fichiers });
    return true;
  } catch (err) {
    // L'utilisateur a annulé la feuille de partage, ou une erreur est survenue.
    // Si c'est un AbortError (annulation), on ne fallback pas — l'utilisateur
    // a exprès fermé la feuille.
    if (err instanceof Error && err.name === "AbortError") {
      return true;
    }
    // Sinon, on fallback sur le lien texte.
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return false;
  }
}

/**
 * Indique si le navigateur courant supporte le partage avec fichiers.
 * Utile pour adapter l'UI (ex: libellé du bouton).
 */
export function supportePartageAvecPhotos(): boolean {
  const nav = navigator as NavigatorAvecShare;
  return (
    typeof nav.canShare === "function" &&
    typeof nav.share === "function" &&
    nav.canShare({ files: [] })
  );
}
