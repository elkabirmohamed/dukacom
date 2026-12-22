// Serverless function : envoie un message WhatsApp (texte) à un numéro
// donné via l'API WhatsApp Business Cloud de Meta.
//
// Utilisé pour :
//   1. Envoyer le reçu de paiement au vendeur après validation MVola
//   2. Envoyer la facture à l'acheteur après enregistrement d'une vente
//
// Configuration (côté Vercel) :
//   WHATSAPP_TOKEN           — jeton d'accès Meta (permanent)
//   WHATSAPP_PHONE_NUMBER_ID — ID du numéro WhatsApp Business
//
// Appel : POST /api/send-whatsapp
//   { "to": "+269...", "message": "texte du message" }

interface WhatsAppRequest {
  method?: string;
  body?: string;
}

interface WhatsAppResponse {
  setHeader(name: string, value: string): void;
  status(code: number): WhatsAppResponse;
  json(body: unknown): void;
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
};

declare const fetch: (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  },
) => Promise<FetchResponse>;

interface Payload {
  to: string;
  message: string;
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export default async function handler(req: WhatsAppRequest, res: WhatsAppResponse): Promise<void> {
  res.setHeader("Content-Type", "application/json");

  if (req.method !== "POST") {
    res.status(405).json({ success: false, error: "Méthode non autorisée. Utilisez POST." });
    return;
  }

  let payload: Payload;
  try {
    const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
    payload = JSON.parse(raw) as Payload;
  } catch {
    res.status(400).json({ success: false, error: "Corps de requête JSON invalide." });
    return;
  }

  if (!payload.to || !payload.message) {
    res.status(400).json({ success: false, error: "Numéro destinataire et message requis." });
    return;
  }

  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    res.status(500).json({
      success: false,
      error: "WHATSAPP_TOKEN ou WHATSAPP_PHONE_NUMBER_ID non configuré sur Vercel.",
    });
    return;
  }

  const to = normalizePhone(payload.to);
  if (to.length < 6) {
    res.status(400).json({ success: false, error: "Numéro de téléphone invalide." });
    return;
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: { body: payload.message },
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("WhatsApp API error:", response.status, errText);
      let hint = "";
      if (response.status === 401) hint = " Token invalide ou révoqué.";
      else if (response.status === 400)
        hint = " Vérifiez le format du numéro et que le numéro WhatsApp Business est actif.";
      res.status(502).json({
        success: false,
        error: `WhatsApp a répondu ${response.status}.${hint}`.trim(),
      });
      return;
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error("send-whatsapp fetch failed:", err);
    res.status(502).json({
      success: false,
      error: "Impossible de joindre l'API WhatsApp.",
    });
  }
}
