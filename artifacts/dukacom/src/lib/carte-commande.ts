// Compose une "carte de commande" visuelle (une seule image JPEG) qui
// contient toutes les vignettes produits + noms + prix + total, façon
// reçu de commande e-commerce. Cette image unique est ensuite partagée
// sur WhatsApp via navigator.share({ files }) — le vendeur reçoit une
// vraie carte visuelle au lieu de simples liens.
//
// Les images produits sont chargées avec crossOrigin="anonymous" ;
// Cloudinary renvoie Access-Control-Allow-Origin: *, donc le canvas
// n'est pas "tainted" et toBlob fonctionne.

import type { LignePanier } from "@/lib/whatsapp";

const KMF = (n: number) => n.toLocaleString("fr-FR");

/** Charge une image distante avec crossOrigin anonyme + timeout. */
function chargerImage(url: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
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

/** Dessine une image en "cover" (rogne pour remplir la zone sans déformer). */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number, y: number, w: number, h: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const ratio = Math.max(w / iw, h / ih);
  const drawW = iw * ratio;
  const drawH = ih * ratio;
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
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

/**
 * Compose l'image de la carte de commande.
 * Renvoie un Blob JPEG, ou null si le canvas n'est pas supporté.
 */
export async function composerCarteCommande(
  lignes: LignePanier[],
  shopName: string,
): Promise<Blob | null> {
  const lignesValides = lignes.filter((l) => l.produit && l.quantite > 0).slice(0, 8);
  if (lignesValides.length === 0) return null;

  const LARGEUR = 800;
  const HAUTEUR_HEADER = 96;
  const HAUTEUR_LIGNE = 132;
  const HAUTEUR_FOOTER = 76;
  const hauteurTotal = HAUTEUR_HEADER + HAUTEUR_LIGNE * lignesValides.length + HAUTEUR_FOOTER;

  const canvas = document.createElement("canvas");
  canvas.width = LARGEUR;
  canvas.height = hauteurTotal;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Fond blanc
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LARGEUR, hauteurTotal);

  // ─── Header (navy) ───────────────────────────────────────────────
  ctx.fillStyle = "#1B3A6B";
  ctx.fillRect(0, 0, LARGEUR, HAUTEUR_HEADER);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px Arial, Helvetica, sans-serif";
  ctx.fillText(tronquer(ctx, shopName, LARGEUR - 48), 24, 42);
  ctx.fillStyle = "#cfe0ff";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText("Commande DukaCom", 24, 72);

  const totalGeneral = lignesValides.reduce(
    (s, l) => s + l.produit.prix_kmf * l.quantite,
    0,
  );

  // ─── Lignes produits ─────────────────────────────────────────────
  for (let i = 0; i < lignesValides.length; i++) {
    const l = lignesValides[i];
    const y = HAUTEUR_HEADER + i * HAUTEUR_LIGNE;

    // Fond alterné pour la lisibilité
    if (i % 2 === 1) {
      ctx.fillStyle = "#f4f6f9";
      ctx.fillRect(0, y, LARGEUR, HAUTEUR_LIGNE);
    }

    // Vignette photo (100x100)
    const thumbX = 24;
    const thumbY = y + 16;
    const thumbSize = 100;
    const img = await chargerImage(l.produit.image_url);
    if (img) {
      drawImageCover(ctx, img, thumbX, thumbY, thumbSize, thumbSize);
    } else {
      ctx.fillStyle = "#e3e8ef";
      ctx.fillRect(thumbX, thumbY, thumbSize, thumbSize);
      ctx.fillStyle = "#98a2b3";
      ctx.font = "13px Arial";
      ctx.textAlign = "center";
      ctx.fillText("Photo", thumbX + thumbSize / 2, thumbY + thumbSize / 2 + 5);
      ctx.textAlign = "left";
    }
    ctx.strokeStyle = "#e3e8ef";
    ctx.lineWidth = 1;
    ctx.strokeRect(thumbX, thumbY, thumbSize, thumbSize);

    // Texte (nom + prix)
    const textX = thumbX + thumbSize + 24;
    const textMaxW = LARGEUR - textX - 90; // laisse de la place pour le badge quantité
    ctx.fillStyle = "#1a1a1a";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText(tronquer(ctx, l.produit.titre, textMaxW), textX, y + 50);

    ctx.fillStyle = "#666";
    ctx.font = "21px Arial, sans-serif";
    const prixUnit = KMF(l.produit.prix_kmf);
    const totalLigne = KMF(l.produit.prix_kmf * l.quantite);
    ctx.fillText(`${prixUnit} KMF × ${l.quantite} = ${totalLigne} KMF`, textX, y + 82);

    // Badge quantité (cercle navy à droite)
    const badgeX = LARGEUR - 48;
    const badgeY = y + HAUTEUR_LIGNE / 2;
    ctx.fillStyle = "#1B3A6B";
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(l.quantite), badgeX, badgeY + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // ─── Footer (total) ──────────────────────────────────────────────
  const yFooter = HAUTEUR_HEADER + lignesValides.length * HAUTEUR_LIGNE;
  ctx.fillStyle = "#1B3A6B";
  ctx.fillRect(0, yFooter, LARGEUR, HAUTEUR_FOOTER);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText("Total", 24, yFooter + 48);
  ctx.textAlign = "right";
  ctx.fillText(`${KMF(totalGeneral)} KMF`, LARGEUR - 24, yFooter + 48);
  ctx.textAlign = "left";

  // Convertir en Blob JPEG
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  });
}
