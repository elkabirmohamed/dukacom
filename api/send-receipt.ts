// Serverless function : envoie le reçu officiel de paiement d'abonnement
// à un commerçant via l'API Resend (https://resend.com).
//
// Pourquoi Resend plutôt qu'EmailJS ?
// - EmailJS est une solution côté client qui exige 3 variables d'env
//   (service ID, template ID, public key) + un template à créer dans
//   leur dashboard. La clé publique est exposée dans le bundle.
// - Resend est une API REST côté serveur : une seule variable
//   RESEND_API_KEY, non exposée au client. Le template HTML est construit
//   ici-même, aucun dashboard à configurer.
//
// Configuration (côté Vercel) :
//   RESEND_API_KEY  — obligatoire, clé API Resend (re_xxx...)
//   RESEND_FROM     — optionnel, adresse d'envoi vérifiée.
//                     Par défaut : onboarding@resend.dev (test uniquement).
//                     En production : utilisez une adresse sur un domaine
//                     vérifié dans Resend (ex : reception@dukacom.com).
//
// Appel (depuis le navigateur admin) :
//   POST /api/send-receipt
//   Content-Type: application/json
//   { "toEmail", "nomEntreprise", "montantKmf", "dateValidation", "dateExpiration" }

interface ReceiptRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: string;
}

interface ReceiptResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ReceiptResponse;
  json(body: unknown): void;
  send(body: string): void;
}

interface FetchResponse {
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

declare const process: {
  env: Record<string, string | undefined>;
};

declare const console: {
  error(...args: unknown[]): void;
  log(...args: unknown[]): void;
};

declare const fetch: (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: unknown;
  },
) => Promise<FetchResponse>;

interface Payload {
  toEmail: string;
  nomEntreprise: string;
  montantKmf: number;
  dateValidation: string;
  dateExpiration: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatKmf(n: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);
}

function buildReceiptHtml(p: Payload): string {
  const montant = escapeHtml(formatKmf(p.montantKmf));
  const nom = escapeHtml(p.nomEntreprise);
  const dateValidation = escapeHtml(p.dateValidation);
  const dateExpiration = escapeHtml(p.dateExpiration);
  return `<div style="font-family: Arial, Helvetica, sans-serif; background-color: #f4f6f8; padding: 32px 0; margin: 0;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.06);">
    <tr>
      <td style="background-color: #1B3A6B; padding: 28px 32px; text-align: center;">
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
          <tr>
            <td style="vertical-align: middle; padding-right: 8px;">
              <div style="width: 32px; height: 32px; border-radius: 8px; background: #25D366; display: inline-block;"></div>
            </td>
            <td style="vertical-align: middle;">
              <span style="color: #ffffff; font-size: 22px; font-weight: bold; letter-spacing: 0.3px;">DukaCom</span>
            </td>
          </tr>
        </table>
        <p style="color: #cfe0ff; font-size: 13px; margin: 10px 0 0 0; letter-spacing: 0.5px; text-transform: uppercase;">
          Reçu Officiel de Paiement d'Abonnement
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="font-size: 16px; color: #1a1a1a; margin: 0 0 16px 0;">
          Bonjour <strong>${nom}</strong>,
        </p>
        <p style="font-size: 14px; color: #444; line-height: 1.6; margin: 0 0 24px 0;">
          Nous vous confirmons la bonne réception de votre paiement par MVola pour le renouvellement de
          votre abonnement sur la plateforme <strong>DukaCom</strong>.
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid #e3e8ef; border-radius: 10px; overflow: hidden; margin-bottom: 24px;">
          <tr>
            <td style="background: #f7f9fc; padding: 14px 18px; font-size: 13px; color: #667; border-bottom: 1px solid #e3e8ef;">Montant payé</td>
            <td style="background: #f7f9fc; padding: 14px 18px; font-size: 14px; color: #1B3A6B; font-weight: bold; text-align: right; border-bottom: 1px solid #e3e8ef;">${montant} KMF</td>
          </tr>
          <tr>
            <td style="padding: 14px 18px; font-size: 13px; color: #667; border-bottom: 1px solid #e3e8ef;">Statut</td>
            <td style="padding: 14px 18px; font-size: 14px; text-align: right; border-bottom: 1px solid #e3e8ef;">
              <span style="background: #e7f8ee; color: #1a9d52; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: bold;">Payé / Validé</span>
            </td>
          </tr>
          <tr>
            <td style="padding: 14px 18px; font-size: 13px; color: #667; border-bottom: 1px solid #e3e8ef;">Date de validation</td>
            <td style="padding: 14px 18px; font-size: 14px; color: #1a1a1a; text-align: right; border-bottom: 1px solid #e3e8ef;">${dateValidation}</td>
          </tr>
          <tr>
            <td style="padding: 14px 18px; font-size: 13px; color: #667;">Valide jusqu'au</td>
            <td style="padding: 14px 18px; font-size: 14px; color: #1a1a1a; text-align: right;">${dateExpiration}</td>
          </tr>
        </table>
        <p style="font-size: 14px; color: #444; line-height: 1.6; margin: 0 0 24px 0;">
          Votre boutique reste active et visible par tous les acheteurs sur DukaCom jusqu'à la date indiquée.
          Pensez à renouveler votre abonnement avant cette date pour ne pas interrompre vos ventes.
        </p>
        <p style="text-align: center; margin: 32px 0 0 0;">
          <a href="https://dukacom.vercel.app" style="background-color: #1B3A6B; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600;">
            Accéder à mon tableau de bord
          </a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px 32px; border-top: 1px solid #e3e8ef;">
        <p style="font-size: 12px; color: #667; margin: 0 0 4px 0;">
          Merci de votre confiance.
        </p>
        <p style="font-size: 11px; color: #98a2b3; margin: 0;">
          © 2026 DukaCom — Annuaire des produits &amp; services professionnels aux Comores
        </p>
      </td>
    </tr>
  </table>
</div>`;
}

export default async function handler(req: ReceiptRequest, res: ReceiptResponse): Promise<void> {
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Méthode non autorisée. Utilisez POST." });
    return;
  }

  // Lecture du corps JSON
  let payload: Payload;
  try {
    const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
    payload = JSON.parse(raw) as Payload;
  } catch {
    res.status(400).json({ success: false, error: "Corps de requête JSON invalide." });
    return;
  }

  const { toEmail, nomEntreprise, montantKmf, dateValidation, dateExpiration } = payload;

  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    res.status(400).json({ success: false, error: "Adresse e-mail destinataire invalide." });
    return;
  }
  if (!nomEntreprise || typeof montantKmf !== "number" || montantKmf < 0) {
    res.status(400).json({ success: false, error: "Paramètres manquants ou invalides." });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      success: false,
      error: "RESEND_API_KEY n'est pas configuré sur Vercel. Ajoutez la variable d'environnement RESEND_API_KEY.",
    });
    return;
  }

  const fromAddress = process.env.RESEND_FROM || "DukaCom <onboarding@resend.dev>";
  const html = buildReceiptHtml({
    toEmail,
    nomEntreprise,
    montantKmf,
    dateValidation: dateValidation || new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }),
    dateExpiration: dateExpiration || "",
  });

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: toEmail,
        subject: "DukaCom - Reçu Officiel de Paiement d'Abonnement",
        html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("Resend API error:", response.status, errText);
      // Le message détaillé de Resend (ex : restriction du mode test) est
      // renvoyé au client pour aider à corriger la configuration.
      let resendMessage = "";
      try {
        const parsed = JSON.parse(errText) as { message?: string };
        resendMessage = parsed.message || "";
      } catch {
        resendMessage = errText.slice(0, 200);
      }
      let hint = "";
      if (response.status === 401 || response.status === 403) {
        hint = " Clé API Resend invalide ou révoquée.";
      } else if (response.status === 422 && /testing emails to your own email/i.test(resendMessage)) {
        hint = " Mode test Resend : avec l'expéditeur par défaut onboarding@resend.dev, Resend n'envoie qu'à l'adresse e-mail de votre propre compte Resend. Pour envoyer les reçus à vos commerçants, vérifiez votre domaine dans Resend puis ajoutez la variable RESEND_FROM sur Vercel (ex : DukaCom <reception@votredomaine.com>).";
      } else if (response.status === 422) {
        hint = " Adresse d'expédition non vérifiée — vérifiez votre domaine dans Resend, ou définissez RESEND_FROM sur Vercel.";
      }
      res.status(502).json({
        success: false,
        error: `Resend a répondu ${response.status}.${hint}`.trim(),
        resendMessage: resendMessage || undefined,
      });
      return;
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error("send-receipt fetch failed:", err);
    res.status(502).json({
      success: false,
      error: "Impossible de joindre l'API Resend. Vérifiez la connexion réseau.",
    });
  }
}
