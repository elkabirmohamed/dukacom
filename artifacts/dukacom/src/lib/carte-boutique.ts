// Compose la « carte officielle de boutique » : une image PNG combinant
// le logo + le nom de DukaCom, le logo + le nom du vendeur, le lien de
// sa vitrine publique et son QR code. Le vendeur la télécharge depuis
// son tableau de bord pour la partager sur WhatsApp, l'imprimer ou
// l'afficher en boutique.
//
// Même technique que carte-commande.ts : canvas 2D + images chargées
// avec crossOrigin="anonymous" (Cloudinary et api.qrserver.com renvoient
// Access-Control-Allow-Origin: *, donc le canvas reste "clean" et
// toBlob fonctionne).

const NAVY = "#1B3A6B";
const BLEU_CLAIR = "#cfe0ff";
const VERT_WA = "#25D366";
const GRIS = "#667085";
const BORDURE = "#e3e8ef";

/** Charge une image distante avec crossOrigin anonyme + timeout. */
function chargerImage(url: string, timeoutMs = 5000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => { img.src = ""; resolve(null); }, timeoutMs);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = url;
  });
}

/** Tronque un texte pour qu'il tienne dans une largeur donnée. */
function tronquer(ctx: CanvasRenderingContext2D, texte: string, maxWidth: number): string {
  if (ctx.measureText(texte).width <= maxWidth) return texte;
  let t = texte;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) {
    t = t.slice(0, -1);
  }
  return t + "…";
}

/** Chemin rectangulaire arrondi (roundRect natif pas partout disponible). */
function rectArrondi(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
) {
  const rayon = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rayon, y);
  ctx.arcTo(x + w, y, x + w, y + h, rayon);
  ctx.arcTo(x + w, y + h, x, y + h, rayon);
  ctx.arcTo(x, y + h, x, y, rayon);
  ctx.arcTo(x, y, x + w, y, rayon);
  ctx.closePath();
}

/** Redessine le logo DukaCom (icône sac shopping, cf. public/icon.svg). */
function dessinerLogoDukacom(ctx: CanvasRenderingContext2D, x: number, y: number, taille: number) {
  const s = taille;
  // Carré blanc arrondi (l'icône telle qu'elle apparaît sur fond navy)
  rectArrondi(ctx, x, y, s, s, s * 0.22);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Corps du sac (trapèze vert)
  ctx.fillStyle = VERT_WA;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.30, y + s * 0.34);
  ctx.lineTo(x + s * 0.70, y + s * 0.34);
  ctx.lineTo(x + s * 0.655, y + s * 0.72);
  ctx.lineTo(x + s * 0.345, y + s * 0.72);
  ctx.closePath();
  ctx.fill();
  // Anse du sac
  ctx.strokeStyle = VERT_WA;
  ctx.lineWidth = Math.max(3, s * 0.06);
  ctx.beginPath();
  ctx.arc(x + s * 0.5, y + s * 0.34, s * 0.115, Math.PI, 0);
  ctx.stroke();
}

/**
 * Compose l'image de la carte de boutique (PNG).
 * Renvoie un Blob, ou null si le canvas n'est pas supporté.
 */
export async function composerCarteBoutique(params: {
  shopName: string;
  shopUrl: string;
  logoUrl: string;
  ville?: string;
  categorie?: string;
}): Promise<Blob | null> {
  const { shopUrl, logoUrl } = params;
  const shopName = params.shopName.trim() || "Ma boutique";

  const LARGEUR = 1000;
  const HAUTEUR = 840;

  const canvas = document.createElement("canvas");
  canvas.width = LARGEUR;
  canvas.height = HAUTEUR;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Fond blanc
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

  // ─── Bandeau DukaCom (navy) ──────────────────────────────────────
  const HAUTEUR_HEADER = 130;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR_HEADER);
  dessinerLogoDukacom(ctx, 48, (HAUTEUR_HEADER - 72) / 2, 72);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Arial, Helvetica, sans-serif";
  ctx.fillText("DukaCom", 140, 62);
  ctx.fillStyle = BLEU_CLAIR;
  ctx.font = "19px Arial, sans-serif";
  ctx.fillText("La marketplace 100% comorienne", 140, 92);

  // ─── Bloc vendeur ────────────────────────────────────────────────
  let y = HAUTEUR_HEADER + 44;

  // Logo vendeur dans un cercle (150 px), centré
  const LOGO_TAILLE = 150;
  const logoX = LARGEUR / 2 - LOGO_TAILLE / 2;
  const logoImg = await chargerImage(logoUrl);
  ctx.save();
  ctx.beginPath();
  ctx.arc(LARGEUR / 2, y + LOGO_TAILLE / 2, LOGO_TAILLE / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (logoImg) {
    const iw = logoImg.naturalWidth || logoImg.width;
    const ih = logoImg.naturalHeight || logoImg.height;
    if (iw && ih) {
      const ratio = Math.max(LOGO_TAILLE / iw, LOGO_TAILLE / ih);
      const dw = iw * ratio;
      const dh = ih * ratio;
      ctx.drawImage(logoImg, logoX + (LOGO_TAILLE - dw) / 2, y + (LOGO_TAILLE - dh) / 2, dw, dh);
    }
  } else {
    // Placeholder : initiale de la boutique sur fond gris clair
    ctx.fillStyle = "#e3e8ef";
    ctx.fillRect(logoX, y, LOGO_TAILLE, LOGO_TAILLE);
    ctx.fillStyle = NAVY;
    ctx.font = "bold 64px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(shopName.charAt(0).toUpperCase(), LARGEUR / 2, y + LOGO_TAILLE / 2 + 4);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  // Contour du cercle logo
  ctx.strokeStyle = BORDURE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(LARGEUR / 2, y + LOGO_TAILLE / 2, LOGO_TAILLE / 2, 0, Math.PI * 2);
  ctx.stroke();

  // Nom du vendeur
  y += LOGO_TAILLE + 36;
  ctx.fillStyle = NAVY;
  ctx.font = "bold 34px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tronquer(ctx, shopName, LARGEUR - 140), LARGEUR / 2, y);
  ctx.textAlign = "left";

  // Ligne méta : ville · catégorie
  const meta = [params.ville?.trim(), params.categorie?.trim()]
    .filter(Boolean)
    .join("  ·  ");
  if (meta) {
    y += 32;
    ctx.fillStyle = GRIS;
    ctx.font = "20px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tronquer(ctx, meta, LARGEUR - 160), LARGEUR / 2, y);
    ctx.textAlign = "left";
  }

  // Lien de la boutique dans une pastille
  y += 44;
  const pillW = LARGEUR - 200;
  const pillH = 50;
  const pillX = LARGEUR / 2 - pillW / 2;
  rectArrondi(ctx, pillX, y, pillW, pillH, pillH / 2);
  ctx.fillStyle = "#eaf1fb";
  ctx.fill();
  ctx.strokeStyle = BLEU_CLAIR;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = NAVY;
  ctx.font = "bold 21px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tronquer(ctx, shopUrl, pillW - 48), LARGEUR / 2, y + pillH / 2 + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // ─── QR code ─────────────────────────────────────────────────────
  y += pillH + 42;
  const QR_TAILLE = 200;
  const BOX_TAILLE = QR_TAILLE + 24;
  const boxX = LARGEUR / 2 - BOX_TAILLE / 2;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=2&color=1B3A6B&data=${encodeURIComponent(shopUrl)}`;
  const qrImg = await chargerImage(qrUrl);
  // Boîte blanche à bordure autour du QR
  rectArrondi(ctx, boxX, y, BOX_TAILLE, BOX_TAILLE, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = BORDURE;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (qrImg) {
    ctx.drawImage(qrImg, boxX + 12, y + 12, QR_TAILLE, QR_TAILLE);
  } else {
    ctx.fillStyle = "#f4f6f9";
    ctx.fillRect(boxX + 12, y + 12, QR_TAILLE, QR_TAILLE);
    ctx.fillStyle = GRIS;
    ctx.font = "15px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("QR indisponible", LARGEUR / 2, y + BOX_TAILLE / 2);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // Légende sous le QR
  y += BOX_TAILLE + 30;
  ctx.fillStyle = NAVY;
  ctx.font = "bold 23px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Scannez pour visiter ma boutique", LARGEUR / 2, y);
  ctx.textAlign = "left";

  // ─── Pied de page ────────────────────────────────────────────────
  ctx.fillStyle = GRIS;
  ctx.font = "16px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("dukacom.vercel.app — achetez local, payez et recevez via WhatsApp", LARGEUR / 2, HAUTEUR - 28);
  ctx.textAlign = "left";

  // Convertir en Blob PNG (net pour le QR et l'impression)
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}
