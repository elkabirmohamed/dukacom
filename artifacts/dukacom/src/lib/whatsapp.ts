import type { ProduitDoc } from "@/lib/firestore-helpers";

export const DUKACOM_SITE_URL = "https://dukacom.vercel.app";

export function buildProductOrderWhatsAppUrl(
  phoneNumber: string,
  product: ProduitDoc,
): string {
  const normalizedPhone = phoneNumber.replace(/\D/g, "");
  const price = product.prix_kmf.toLocaleString("fr-FR");
  const productId = product.id_produit;
  if (!productId) {
    throw new Error("Impossible de partager un produit sans identifiant.");
  }

  const productUrl = `${DUKACOM_SITE_URL}/produit/${encodeURIComponent(productId)}`;
  const message =
    `Bonjour, je souhaite commander : ${product.titre} (${price} KMF).\n\n` +
    `Voir le produit : ${productUrl}`;

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

// ─── Commande multi-produits (panier) ────────────────────────────────────────

export interface LignePanier {
  produit: ProduitDoc;
  quantite: number;
}

/**
 * Construit le TEXTE du message de commande panier (sans les liens des
 * photos), utilisé quand les vraies photos sont jointes via Web Share.
 * Même structure que buildCartOrderWhatsAppUrl mais sans les URL photos.
 */
export function buildCartOrderMessage(
  lignes: LignePanier[],
  shopName?: string,
): string {
  const lignesValides = lignes.filter((l) => l.produit && l.quantite > 0);
  const intro = shopName
    ? `Bonjour ${shopName}, je souhaite commander :\n\n`
    : "Bonjour, je souhaite commander :\n\n";
  const detail = lignesValides
    .map((l) => {
      const prixUnit = l.produit.prix_kmf.toLocaleString("fr-FR");
      const totalLigne = (l.produit.prix_kmf * l.quantite).toLocaleString("fr-FR");
      return `• ${l.produit.titre} — ${prixUnit} KMF × ${l.quantite} = ${totalLigne} KMF`;
    })
    .join("\n");
  const totalGeneral = lignesValides.reduce(
    (sum, l) => sum + l.produit.prix_kmf * l.quantite,
    0,
  );
  const total = `\n\n*Total : ${totalGeneral.toLocaleString("fr-FR")} KMF*`;
  const shopUrl = lignesValides[0]?.produit.id_entreprise_fk
    ? `\n\nVoir la boutique : ${DUKACOM_SITE_URL}/boutique/${encodeURIComponent(
        lignesValides[0].produit.id_entreprise_fk,
      )}`
    : "";
  return `${intro}${detail}${total}${shopUrl}`;
}

/**
 * Construit un lien wa.me pré-rempli avec une commande groupant plusieurs
 * produits. Le message liste chaque ligne (nom, quantité, prix unitaire,
 * total ligne) puis le total général, suivi du lien vers la boutique.
 *
 * Utilisé par la page boutique (ShopPage) pour le panier multi-produits.
 */
export function buildCartOrderWhatsAppUrl(
  phoneNumber: string,
  lignes: LignePanier[],
  shopName?: string,
): string {
  const normalizedPhone = phoneNumber.replace(/\D/g, "");

  const lignesValides = lignes.filter(
    (l) => l.produit && l.quantite > 0,
  );

  // En-tête
  const intro =
    shopName
      ? `Bonjour ${shopName}, je souhaite commander :\n\n`
      : "Bonjour, je souhaite commander :\n\n";

  // Détail des lignes — chaque produit est suivi du lien de sa photo
  // pour que le vendeur puisse identifier visuellement chaque article
  // (WhatsApp génère un aperçu de l'image quand le lien est cliqué).
  const detail = lignesValides
    .map((l) => {
      const prixUnit = l.produit.prix_kmf.toLocaleString("fr-FR");
      const totalLigne = (l.produit.prix_kmf * l.quantite).toLocaleString("fr-FR");
      const ligne = `• ${l.produit.titre} — ${prixUnit} KMF × ${l.quantite} = ${totalLigne} KMF`;
      const photo = l.produit.image_url
        ? `\n  Photo : ${l.produit.image_url}`
        : "";
      return ligne + photo;
    })
    .join("\n");

  // Total général
  const totalGeneral = lignesValides.reduce(
    (sum, l) => sum + l.produit.prix_kmf * l.quantite,
    0,
  );
  const total = `\n\n*Total : ${totalGeneral.toLocaleString("fr-FR")} KMF*`;

  // Lien vers la boutique (si au moins un produit a un id)
  const premierProduitId = lignesValides.find((l) => l.produit.id_produit)?.produit
    .id_produit;
  const shopUrl = premierProduitId
    ? `\n\nVoir la boutique : ${DUKACOM_SITE_URL}/boutique/${encodeURIComponent(
        lignesValides[0]?.produit.id_entreprise_fk ?? "",
      )}`
    : "";

  const message = `${intro}${detail}${total}${shopUrl}`;

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

// ─── Demande de devis (B2B) ──────────────────────────────────────────────────

/**
 * Construit un lien wa.me pré-rempli pour une demande de devis
 * professionnel (achat en gros / quantité). Le message indique la
 * boutique, le produit, la quantité souhaitée et la ville de livraison.
 */
export function buildDevisWhatsAppUrl(params: {
  phoneNumber: string;
  shopName?: string;
  productName?: string;
  quantite?: string;
  ville?: string;
}): string {
  const normalizedPhone = params.phoneNumber.replace(/\D/g, "");
  const lignes: string[] = [];
  lignes.push(
    params.shopName
      ? `Bonjour ${params.shopName}, je souhaite demander un devis.`
      : "Bonjour, je souhaite demander un devis.",
  );
  lignes.push("");
  if (params.productName) lignes.push(`Produit : ${params.productName}`);
  if (params.quantite) lignes.push(`Quantité souhaitée : ${params.quantite}`);
  if (params.ville) lignes.push(`Ville de livraison : ${params.ville}`);
  lignes.push("");
  lignes.push("Pouvez-vous me communiquer votre meilleur prix et les conditions (délai, paiement) ?");
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(lignes.join("\n"))}`;
}
