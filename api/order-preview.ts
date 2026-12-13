// Serverless function : génère une page HTML avec les meta Open Graph
// pour qu'WhatsApp affiche un APERÇU DU LIEN avec l'image de la carte de
// commande directement dans la conversation.
//
// Quand un lien vers cette page est inclus dans un message wa.me, le
// crawler de WhatsApp récupère les balises og:image / og:title /
// og:description et affiche une carte d'aperçu avec la photo.
//
// Appel : GET /api/order-preview?img=<cloudinary_url>&shop=<nom>&total=<kmf>
// Retourne : HTML avec meta Open Graph pointant vers l'image Cloudinary.

interface PreviewRequest {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}

interface PreviewResponse {
  setHeader(name: string, value: string): void;
  status(code: number): PreviewResponse;
  send(body: string): void;
}

const SITE_URL = "https://dukacom.vercel.app";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getQueryParam(query: PreviewRequest["query"], key: string): string {
  const v = query[key];
  return Array.isArray(v) ? (v[0] || "") : (v || "");
}

export default async function handler(req: PreviewRequest, res: PreviewResponse): Promise<void> {
  const imgUrl = getQueryParam(req.query, "img");
  const shop = getQueryParam(req.query, "shop") || "DukaCom";
  const total = getQueryParam(req.query, "total") || "";
  const nb = getQueryParam(req.query, "nb") || "";

  if (!imgUrl) {
    res.status(400).send("Paramètre 'img' manquant.");
    return;
  }

  const title = `Commande ${shop}${nb ? ` (${nb} articles)` : ""}`;
  const description = total
    ? `Commande ${shop} — ${nb} article(s), total ${total} KMF. Voir le détail sur DukaCom.`
    : `Commande envoyée via DukaCom — la marketplace 100% comorienne.`;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(imgUrl)}" />
  <meta property="og:image:width" content="800" />
  <meta property="og:image:height" content="400" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${SITE_URL}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(imgUrl)}" />
</head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f4f6f8;">
  <div style="max-width:800px;margin:0 auto;padding:20px;">
    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(title)}" style="width:100%;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,0.1);" />
    <p style="text-align:center;color:#667;font-size:14px;margin-top:16px;">
      Commande envoyée via <a href="${SITE_URL}">DukaCom</a> — la marketplace 100% comorienne.
    </p>
  </div>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
}
