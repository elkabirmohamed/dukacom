// Envoi des reçus de paiement d'abonnement via la fonction serverless
// /api/send-receipt (qui utilise l'API Resend côté serveur).
//
// Anciennement basé sur EmailJS (côté client, 3 variables + template).
// Désormais : un seul appel POST à /api/send-receipt, qui détient la clé
// API Resend côté serveur (RESEND_API_KEY sur Vercel).

export interface RecuEmailParams {
  toEmail: string;
  nomEntreprise: string;
  montantKmf: number;
  dateValidation: Date;
  dateExpiration: Date;
}

function formatDateFr(date: Date): string {
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

export type RaisonEchecRecu =
  | "email_manquant"
  | "erreur_envoi"
  | "reseau";

export interface ResultatEnvoiRecu {
  envoye: boolean;
  raison?: RaisonEchecRecu;
  detail?: string;
}

/**
 * Indique si l'envoi d'e-mail est « configuré ».
 * Avec l'approche serverless, la configuration (RESEND_API_KEY) est
 * vérifiée côté serveur à chaque appel. On renvoie donc toujours true
 * côté client — le statut réel est indiqué par le résultat de l'envoi.
 */
export function isEmailjsConfigured(): boolean {
  return true;
}

/**
 * Envoie le reçu officiel de paiement d'abonnement au commerçant via
 * la fonction serverless /api/send-receipt.
 *
 * Ne bloque jamais le flux de validation admin : les erreurs sont
 * journalisées mais n'interrompent pas l'activation de l'abonnement.
 */
export async function sendRecuPaiementEmail(params: RecuEmailParams): Promise<ResultatEnvoiRecu> {
  if (!params.toEmail) {
    return { envoye: false, raison: "email_manquant" };
  }

  try {
    const response = await fetch("/api/send-receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toEmail: params.toEmail,
        nomEntreprise: params.nomEntreprise,
        montantKmf: params.montantKmf,
        dateValidation: formatDateFr(params.dateValidation),
        dateExpiration: formatDateFr(params.dateExpiration),
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      resendMessage?: string;
    };

    if (response.ok && data.success) {
      return { envoye: true };
    }

    // Le message détaillé de Resend (ex : restriction du mode test) est
    // ajouté au détail pour aider à corriger la configuration.
    const detail = [data.error, data.resendMessage].filter(Boolean).join(" — ");

    return {
      envoye: false,
      raison: "erreur_envoi",
      detail: detail || `Réponse HTTP ${response.status}`,
    };
  } catch (err) {
    console.error("Échec de l'envoi du reçu par e-mail :", err);
    return {
      envoye: false,
      raison: "reseau",
      detail: err instanceof Error ? err.message : "erreur réseau",
    };
  }
}
