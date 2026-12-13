// Serverless function : envoie une commande (image + texte) au vendeur
// via l'API WhatsApp Business Cloud de Meta.
//
// Contrairement aux liens wa.me (qui ne supportent que du texte), l'API
// Business Cloud permet d'envoyer de VRAIES images directement dans la
// conversation WhatsApp du vendeur — exactement ce que veut l'utilisateur.
//
// Configuration (côté Vercel) :
//   WHATSAPP_TOKEN           — obligatoire, jeton d'accès Meta (permanent)
//   WHATSAPP_PHONE_NUMBER_ID — obligatoire, ID du numéro WhatsApp Business
//
// Le message est envoyé DEPUIS le numéro WhatsApp Business de DukaCom
// vers le numéro du vendeur. Le vendeur reçoit l'image + le texte dans
// sa conversation WhatsApp.
//
// Appel (depuis le navigateur) :
//   POST /api/send-order
//   { "sellerPhone", "buyerName", "products": [{titre, prix_kmf, quantite, image_url}], "shopName" }

interface OrderRequest {
  method?: string;
  body?: string;
}

interface OrderResponse {
  setHeader(name: string, value: string): void;
  status(code: number): OrderResponse;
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

interface ProductOrder {
  titre: string;
  prix_kmf: number;
  quantite: number;
  image_url?: string;
}

interface Payload {
  sellerPhone: string;
  buyerName?: string;
  shopName?: string;
  products: ProductOrder[];
}

const KMF = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

function buildCaption(p: Payload): string {
  const intro = `Bonjour${p.shopName ? ` ${p.shopName}` : ""}, ${
    p.buyerName ? `${p.buyerName} ` : ""
  }souhaite commander :\n\n`;

  const detail = p.products
    .map((prod) => {
      const prixUnit = KMF(prod.prix_kmf);
      const totalLigne = KMF(prod.prix_kmf * prod.quantite);
      return `• ${prod.titre} — ${prixUnit} KMF × ${prod.quantite} = ${totalLigne} KMF`;
    })
    .join("\n");

  const totalGeneral = p.products.reduce(
    (s, prod) => s + prod.prix_kmf * prod.quantite,
    0,
  );
  const total = `\n\n*Total : ${KMF(totalGeneral)} KMF*`;
  const footer = `\n\n— Commande envoyée via DukaCom`;

  return `${intro}${detail}${total}${footer}`;
}

export default async function handler(req: OrderRequest, res: OrderResponse): Promise<void> {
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

  const { sellerPhone, products } = payload;
  if (!sellerPhone || !products || products.length === 0) {
    res.status(400).json({ success: false, error: "Numéro vendeur et produits requis." });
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

  const to = normalizePhone(sellerPhone);
  if (to.length < 6) {
    res.status(400).json({ success: false, error: "Numéro de téléphone invalide." });
    return;
  }

  const caption = buildCaption(payload);

  // Pour l'image : on prend la première photo produit disponible.
  // L'API WhatsApp supporte image.link (URL publique) — Cloudinary OK.
  const firstImage = products.find((p) => p.image_url)?.image_url;

  // Si on a une image, on envoie un message de type "image" avec la
  // légende (le texte de la commande). Sinon, on envoie un texte seul.
  const body = firstImage
    ? JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "image",
        image: { link: firstImage, caption },
      })
    : JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { body: caption },
      });

  try {
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body,
      },
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("WhatsApp API error:", response.status, errText);
      let hint = "";
      if (response.status === 401) hint = " Token WHATSAPP_TOKEN invalide.";
      else if (response.status === 400)
        hint = " Vérifiez le numéro du vendeur (format international sans +) et que le numéro WhatsApp Business est actif.";
      res.status(502).json({
        success: false,
        error: `WhatsApp a répondu ${response.status}.${hint}`.trim(),
      });
      return;
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error("send-order fetch failed:", err);
    res.status(502).json({
      success: false,
      error: "Impossible de joindre l'API WhatsApp.",
    });
  }
}
