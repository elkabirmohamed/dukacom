// Envoie une commande sur WhatsApp avec une CARTE VISUELLE :
//   1. compose la carte de commande (canvas → image JPEG)
//   2. téléverse l'image sur Cloudinary (upload non signé, preset ml_default)
//   3. crée un lien vers /api/order-preview qui contient les meta Open Graph
//   4. ouvre le WhatsApp du vendeur (wa.me) avec le texte + le lien de preview
//
// Quand le vendeur reçoit le message, WhatsApp génère un APERÇU DU LIEN
// (link preview) avec l'image de la carte de commande — le vendeur voit
// donc la photo directement dans sa conversation WhatsApp.
//
// C'est le même mécanisme qui fait qu'un lien produit partagé sur WhatsApp
// affiche la photo du produit. Aucune API Business Cloud nécessaire.

import { composerCarteCommande } from "@/lib/carte-commande";
import { uploadToCloudinary } from "@/lib/storage-helpers";
import type { LignePanier } from "@/lib/whatsapp";

const KMF = (n: number) => n.toLocaleString("fr-FR");

interface OptionsCommande {
  lignes: LignePanier[];
  sellerPhone: string;
  shopName: string;
  // URL wa.me de secours (texte seul, sans lien de preview).
  waMeUrl: string;
}

type StatutCommande =
  | "ok-avec-preview"   // carte composée + uploadée + lien dans le message
  | "ok-wame-seul";     // fallback : wa.me texte seul (upload échoué)

/**
 * Compose la carte visuelle, la téléverse sur Cloudinary, et ouvre le
 * WhatsApp du vendeur avec un message contenant le lien de preview.
 */
export async function commanderSurWhatsApp(opts: OptionsCommande): Promise<StatutCommande> {
  const lignesValides = opts.lignes.filter((l) => l.produit && l.quantite > 0);
  const totalGeneral = lignesValides.reduce(
    (s, l) => s + l.produit.prix_kmf * l.quantite,
    0,
  );

  // 1. Compose l'image de la carte de commande.
  let previewUrl = "";
  try {
    const blob = await composerCarteCommande(opts.lignes, opts.shopName);
    if (blob) {
      const file = new File(
        [blob],
        `commande-${Date.now()}.jpg`,
        { type: "image/jpeg" },
      );
      // 2. Téléverse sur Cloudinary (upload non signé).
      const imageUrl = await uploadToCloudinary(file, `commandes/${Date.now()}`);
      // 3. Construit l'URL de la page de preview avec meta Open Graph.
      const params = new URLSearchParams({
        img: imageUrl,
        shop: opts.shopName,
        total: String(totalGeneral),
        nb: String(lignesValides.length),
      });
      previewUrl = `${window.location.origin}/api/order-preview?${params.toString()}`;
    }
  } catch {
    // Si l'upload échoue, on continue sans preview.
  }

  // 4. Ouvre le WhatsApp du vendeur.
  if (previewUrl) {
    // Construit un message wa.me avec le texte de la commande + le lien
    // de preview. WhatsApp montrera l'aperçu de l'image automatiquement.
    const message =
      `Bonjour ${opts.shopName}, je souhaite commander :\n\n` +
      lignesValides
        .map((l) => {
          const prixUnit = KMF(l.produit.prix_kmf);
          const totalLigne = KMF(l.produit.prix_kmf * l.quantite);
          return `• ${l.produit.titre} — ${prixUnit} KMF × ${l.quantite} = ${totalLigne} KMF`;
        })
        .join("\n") +
      `\n\n*Total : ${KMF(totalGeneral)} KMF*\n\nVoir la carte visuelle de la commande :\n${previewUrl}`;

    const normalizedPhone = opts.sellerPhone.replace(/\D/g, "");
    const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    return "ok-avec-preview";
  }

  // Fallback : wa.me texte seul (sans lien de preview).
  window.open(opts.waMeUrl, "_blank", "noopener,noreferrer");
  return "ok-wame-seul";
}
