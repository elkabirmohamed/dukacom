// Envoie une commande au vendeur :
//   1. POST /api/send-order → envoie l'image + le texte directement dans
//      le WhatsApp du vendeur via l'API WhatsApp Business Cloud.
//   2. Ouvre wa.me → l'acheteur peut discuter directement avec le vendeur.
//
// L'API Business Cloud est le SEUL moyen d'envoyer de vraies images dans
// WhatsApp (wa.me ne supporte que du texte). Si WHATSAPP_TOKEN n'est pas
// configuré, on ouvre quand même wa.me avec le texte.

import type { LignePanier } from "@/lib/whatsapp";

interface ProductOrder {
  titre: string;
  prix_kmf: number;
  quantite: number;
  image_url?: string;
}

interface OptionsCommande {
  lignes: LignePanier[];
  sellerPhone: string;
  shopName: string;
  buyerName?: string;
  // URL wa.me pour ouvrir le chat direct (fallback / complément).
  waMeUrl: string;
}

type StatutCommande =
  | "ok-api"        // l'API a envoyé l'image + texte au vendeur
  | "ok-wame-seul"  // l'API n'était pas configurée, wa.me ouvert en texte
  | "erreur-api";   // l'API a échoué, wa.me ouvert quand même

export async function commanderSurWhatsApp(opts: OptionsCommande): Promise<StatutCommande> {
  const products: ProductOrder[] = opts.lignes
    .filter((l) => l.produit && l.quantite > 0)
    .map((l) => ({
      titre: l.produit.titre,
      prix_kmf: l.produit.prix_kmf,
      quantite: l.quantite,
      image_url: l.produit.image_url || undefined,
    }));

  let apiOk = false;
  if (products.length > 0) {
    try {
      const res = await fetch("/api/send-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerPhone: opts.sellerPhone,
          buyerName: opts.buyerName || undefined,
          shopName: opts.shopName,
          products,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean };
      apiOk = res.ok && data.success === true;
    } catch {
      apiOk = false;
    }
  }

  // Ouvre le chat WhatsApp direct (wa.me) dans tous les cas, pour que
  // l'acheteur puisse confirmer la commande par texte avec le vendeur.
  window.open(opts.waMeUrl, "_blank", "noopener,noreferrer");

  return apiOk ? "ok-api" : "ok-wame-seul";
}
