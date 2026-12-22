// Envoie des messages WhatsApp (reçus de paiement, factures) via la
// fonction serverless /api/send-whatsapp (API WhatsApp Business Cloud).

import type { VenteDoc } from "@/lib/firestore-helpers";

const KMF = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 0 });

export type StatutEnvoiWA = "envoyé" | "non_configuré" | "erreur";

export interface ResultatEnvoiWA {
  envoyé: boolean;
  statut: StatutEnvoiWA;
  detail?: string;
}

async function postWhatsApp(to: string, message: string): Promise<ResultatEnvoiWA> {
  try {
    const res = await fetch("/api/send-whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, message }),
    });
    const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
    if (res.ok && data.success) {
      return { envoyé: true, statut: "envoyé" };
    }
    return { envoyé: false, statut: "non_configuré", detail: data.error || `HTTP ${res.status}` };
  } catch (err) {
    return { envoyé: false, statut: "erreur", detail: err instanceof Error ? err.message : "erreur réseau" };
  }
}

/** Construit et envoie le reçu de paiement d'abonnement au vendeur. */
export async function envoyerRecuWhatsApp(params: {
  sellerPhone: string;
  shopName: string;
  montantKmf: number;
  dateValidation: Date;
  dateExpiration: Date;
}): Promise<ResultatEnvoiWA> {
  const message =
    `*Reçu de Paiement — DukaCom*\n\n` +
    `Boutique : ${params.shopName}\n` +
    `Montant payé : ${KMF(params.montantKmf)} KMF\n` +
    `Statut : Payé / Validé\n` +
    `Date de validation : ${params.dateValidation.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}\n` +
    `Valide jusqu'au : ${params.dateExpiration.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}\n\n` +
    `Votre boutique reste active. Merci de votre confiance !\n` +
    `— DukaCom`;

  return postWhatsApp(params.sellerPhone, message);
}

/** Construit et envoie la facture à l'acheteur. */
export async function envoyerFactureWhatsApp(params: {
  buyerPhone: string;
  shopName: string;
  numeroFacture: string;
  ventes: VenteDoc[];
  totalKmf: number;
}): Promise<ResultatEnvoiWA> {
  const date = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
  const lignes = params.ventes
    .map((v) => `• ${v.nom_produit} — ${KMF(v.prix_unitaire_kmf)} KMF × ${v.quantite} = ${KMF(v.prix_unitaire_kmf * v.quantite)} KMF`)
    .join("\n");

  const message =
    `*Facture ${params.numeroFacture} — DukaCom*\n\n` +
    `Boutique : ${params.shopName}\n` +
    `Date : ${date}\n\n` +
    `${lignes}\n\n` +
    `*Total : ${KMF(params.totalKmf)} KMF*\n\n` +
    `Merci de votre achat !\n` +
    `— DukaCom`;

  return postWhatsApp(params.buyerPhone, message);
}
