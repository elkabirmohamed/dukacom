// Partage d'une commande WhatsApp avec les VRAIES photos des produits
// attachées (pas seulement des liens), via l'API Web Share du navigateur.
//
// Limitation de WhatsApp : les liens wa.me/?text=... ne supportent que du
// texte. Pour envoyer de vraies photos, on utilise navigator.share({ files })
// qui ouvre la feuille de partage native (WhatsApp...) avec les images jointes.
//
// Compatibilité : Chrome Android 76+, Safari iOS 15+. Desktop : non supporté
// → fallback wa.me texte.
//
// Robustesse :
//   - Pas de pré-check canShare({files:[]}) (bogué sur certains navigateurs
//     avec un tableau vide). On essaye navigator.share directement.
//   - Fetch des images en parallèle avec timeout de 4 s pour préserver le
//     « user gesture » requis par navigator.share.
//   - Si le partage échoue (non supporté, erreur, annulation), fallback
//     sur le lien wa.me texte (avec les URL des photos dans le texte).

interface ImageAPartager {
  url: string;
  nom: string;
}

interface OptionsPartage {
  texte: string;
  images: ImageAPartager[];
  fallbackUrl: string;
}

type StatutPartage =
  | "partage-avec-photos"   // navigator.share avec fichiers réussi
  | "partage-texte-seul"    // navigator.share texte seul (pas de photos)
  | "fallback-wa-me"        // fallback sur le lien wa.me
  | "annule";               // l'utilisateur a annulé la feuille de partage

interface ShareData {
  text?: string;
  title?: string;
  files?: File[];
}

interface NavigatorAvecShare {
  canShare?(data?: ShareData): boolean;
  share?(data?: ShareData): Promise<void>;
}

/** Télécharge une image distante en Blob, avec timeout. */
async function fetchImageBlob(url: string, timeoutMs: number): Promise<Blob | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { mode: "cors", signal: controller.signal });
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Partage la commande. Retourne un statut pour que l'appelant puisse
 * afficher un toast approprié.
 */
export async function partagerAvecPhotos(opts: OptionsPartage): Promise<StatutPartage> {
  const nav = navigator as NavigatorAvecShare;

  // Si le navigateur ne supporte pas du tout navigator.share (desktop),
  // on fallback directement sur le lien wa.me texte.
  if (typeof nav.share !== "function") {
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return "fallback-wa-me";
  }

  // Télécharge les images en parallèle (max 6, timeout 4 s par image)
  // pour rester dans la fenêtre du user gesture (~5 s sur Chrome).
  const images = opts.images.slice(0, 6);
  const blobs = await Promise.all(
    images.map((img) => fetchImageBlob(img.url, 4000)),
  );

  const fichiers: File[] = [];
  blobs.forEach((blob, i) => {
    if (!blob) return;
    const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
    const nomFichier = `${images[i].nom.replace(/[^a-z0-9-]+/gi, "-").toLowerCase().slice(0, 40) || "produit"}.${ext}`;
    try {
      fichiers.push(new File([blob], nomFichier, { type: blob.type || "image/jpeg" }));
    } catch {
      // ignore
    }
  });

  // Tentative de partage avec fichiers (sans pré-check canShare qui est
  // bogué avec un tableau vide sur certains navigateurs).
  if (fichiers.length > 0) {
    try {
      // Vérifie canShare avec de VRAIS fichiers si la fonction existe.
      if (typeof nav.canShare === "function" && !nav.canShare({ files: fichiers })) {
        // canShare dit non → essayons quand même le partage texte seul.
        throw new Error("canShare false");
      }
      await nav.share!({ text: opts.texte, files: fichiers });
      return "partage-avec-photos";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "annule";
      }
      // continue vers fallback ci-dessous
    }
  }

  // Fallback : partager le texte seul (sans fichiers) si navigator.share
  // existe, sinon ouvrir le lien wa.me.
  try {
    await nav.share!({ text: opts.texte });
    return "partage-texte-seul";
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return "annule";
    }
    // Dernier recours : ouvrir le lien wa.me avec le texte + liens photos.
    window.open(opts.fallbackUrl, "_blank", "noopener,noreferrer");
    return "fallback-wa-me";
  }
}

/**
 * Indique si le navigateur courant supporte navigator.share (texte).
 * Utile pour adapter l'UI.
 */
export function supportePartage(): boolean {
  return typeof (navigator as NavigatorAvecShare).share === "function";
}
