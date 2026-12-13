import { useEffect, useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, Loader2, MessageCircle, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  EntrepriseDoc,
  getEntreprise,
  getProduit,
  isEntrepriseSubscriptionActive,
  ProduitDoc,
} from "@/lib/firestore-helpers";
import { buildProductOrderWhatsAppUrl, DUKACOM_SITE_URL, type LignePanier } from "@/lib/whatsapp";
import { partagerCarteCommande } from "@/lib/partage-images";
import { useSubscriptionClock } from "@/hooks/use-subscription-clock";
import SubscriptionUnavailable from "@/components/SubscriptionUnavailable";
import ShareButtons from "@/components/shop/ShareButtons";
import { useToast } from "@/hooks/use-toast";

function useProductMetadata(product: ProduitDoc | null) {
  useEffect(() => {
    if (!product) return;

    const oldTitle = document.title;
    const previousMeta: Array<{
      element: HTMLMetaElement;
      originalContent: string | null;
      existed: boolean;
    }> = [];

    const setMeta = (attribute: "name" | "property", key: string, content: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
      );
      const existed = element !== null;
      const originalContent = element?.getAttribute("content") ?? null;

      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }

      previousMeta.push({ element, originalContent, existed });
      element.setAttribute("content", content);
    };

    const price = product.prix_kmf.toLocaleString("fr-FR");
    const description = `${price} KMF - Disponible sur DukaCom`;
    const pageUrl = `${DUKACOM_SITE_URL}/produit/${encodeURIComponent(product.id_produit ?? "")}`;

    document.title = `${product.titre} | DukaCom`;
    setMeta("name", "description", description);
    setMeta("property", "og:title", product.titre);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", pageUrl);
    setMeta("property", "og:type", "product");
    if (product.image_url) {
      setMeta("property", "og:image", product.image_url);
      setMeta("property", "og:image:alt", product.titre);
    }
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", product.titre);
    setMeta("name", "twitter:description", description);
    if (product.image_url) setMeta("name", "twitter:image", product.image_url);

    return () => {
      document.title = oldTitle;
      for (const item of previousMeta.reverse()) {
        if (item.existed && item.originalContent !== null) {
          item.element.setAttribute("content", item.originalContent);
        } else {
          item.element.remove();
        }
      }
    };
  }, [product]);
}

export default function ProductPage() {
  const [, params] = useRoute("/produit/:id");
  const { toast } = useToast();
  const [product, setProduct] = useState<ProduitDoc | null>(null);
  const [shop, setShop] = useState<EntrepriseDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [shopUnavailable, setShopUnavailable] = useState(false);
  const [currentImage, setCurrentImage] = useState<string>("");
  const now = useSubscriptionClock(shop ? [shop] : []);

  // Galerie : image principale + photos supplémentaires.
  const galleryImages = useMemo(() => {
    if (!product) return [];
    const imgs: string[] = [];
    if (product.image_url) imgs.push(product.image_url);
    if (product.images_url && product.images_url.length > 0) {
      product.images_url.forEach((u) => {
        if (u && !imgs.includes(u)) imgs.push(u);
      });
    }
    return imgs;
  }, [product]);

  // Quand la galerie change, s'assurer que currentImage est valide.
  useEffect(() => {
    if (galleryImages.length > 0 && !galleryImages.includes(currentImage)) {
      setCurrentImage(galleryImages[0]);
    }
  }, [galleryImages, currentImage]);

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      setShopUnavailable(false);
      if (!params?.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(false);
      setProduct(null);
      setShop(null);
      setShopUnavailable(false);

      try {
        const loadedProduct = await getProduit(params.id);
        if (!loadedProduct) {
          if (!cancelled) setLoadError(true);
          return;
        }

        const loadedShop = await getEntreprise(loadedProduct.id_entreprise_fk);
        if (!loadedShop) {
          if (!cancelled) setLoadError(true);
          return;
        }
        if (!isEntrepriseSubscriptionActive(loadedShop)) {
          if (!cancelled) {
            setShop(loadedShop);
            setShopUnavailable(true);
          }
          return;
        }

        if (!cancelled) {
          setProduct(loadedProduct);
          setShop(loadedShop);
        }
      } catch (error) {
        console.error("Impossible de charger le produit partagé.", error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProduct();
    return () => {
      cancelled = true;
    };
  }, [params?.id]);

  const publicProduct =
    shop && isEntrepriseSubscriptionActive(shop, now) ? product : null;
  useProductMetadata(publicProduct);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Chargement du produit" />
      </div>
    );
  }

  if (
    shopUnavailable ||
    (shop && !isEntrepriseSubscriptionActive(shop, now))
  ) {
    return <SubscriptionUnavailable />;
  }

  if (loadError || !product) {
    return (
      <main className="container mx-auto px-4 py-20 text-center">
        <h1 className="mb-3 text-2xl font-bold">Produit introuvable</h1>
        <p className="mb-6 text-muted-foreground">
          Ce produit n’existe pas ou n’est plus disponible.
        </p>
        <Button asChild>
          <Link href="/">Retour au catalogue</Link>
        </Button>
      </main>
    );
  }

  const price = product.prix_kmf.toLocaleString("fr-FR");
  const handleWhatsApp = async () => {
    if (!shop?.whatsapp_num) return;
    const fallbackUrl = buildProductOrderWhatsAppUrl(shop.whatsapp_num, product);
    const prix = product.prix_kmf.toLocaleString("fr-FR");
    const texte = `Bonjour, je souhaite commander : ${product.titre} (${prix} KMF).\n\nVoir le produit : ${DUKACOM_SITE_URL}/produit/${encodeURIComponent(product.id_produit ?? "")}`;
    const ligneUnique: LignePanier[] = [{ produit: product, quantite: 1 }];
    const statut = await partagerCarteCommande({
      lignes: ligneUnique,
      texte,
      shopName: shop.nom_entreprise,
      fallbackUrl,
    });
    if (statut === "partage-avec-photo") {
      toast({ title: "Commande envoyée", description: "La carte visuelle du produit est dans WhatsApp." });
    } else if (statut === "fallback-wa-me") {
      toast({ title: "Lien WhatsApp ouvert", description: "Partage non supporté sur cet appareil — lien dans le message." });
    }
  };

  return (
    <main className="container mx-auto w-full max-w-5xl px-4 py-8">
      <Button variant="ghost" asChild className="mb-6 -ml-2">
        <Link href={shop?.id_entreprise ? `/boutique/${shop.id_entreprise}` : "/"}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {shop ? `Retour à ${shop.nom_entreprise}` : "Retour au catalogue"}
        </Link>
      </Button>

      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-2">
          <div className="flex flex-col">
            <div className="aspect-square bg-muted">
              {currentImage ? (
                <img
                  src={currentImage}
                  alt={product.titre}
                  className="h-full w-full object-cover"
                  fetchPriority="high"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  Image non disponible
                </div>
              )}
            </div>
            {galleryImages.length > 1 && (
              <div className="flex gap-2 p-3 overflow-x-auto bg-muted/30">
                {galleryImages.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentImage(img)}
                    className={`h-16 w-16 shrink-0 rounded-md overflow-hidden border-2 transition-all ${
                      currentImage === img ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                    aria-label={`Photo ${i + 1}`}
                  >
                    <img src={img} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <CardContent className="flex flex-col p-6 md:p-8">
            {product.categorie && (
              <span className="mb-4 self-start rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">
                {product.categorie}
              </span>
            )}
            <h1 className="text-2xl font-bold leading-tight md:text-3xl">{product.titre}</h1>
            <p className="mt-3 text-2xl font-bold text-primary">{price} KMF</p>
            {typeof product.quantite_min_commande === "number" && product.quantite_min_commande > 1 && (
              <p className="mt-2 text-sm font-medium text-orange-600">
                Minimum {product.quantite_min_commande} unités par commande (vente en gros).
              </p>
            )}
            {product.description && (
              <p className="mt-6 whitespace-pre-line text-muted-foreground">
                {product.description}
              </p>
            )}
            {shop && (
              <Link
                href={`/boutique/${shop.id_entreprise}`}
                className="mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary hover:underline"
              >
                <Store className="h-4 w-4" />
                {shop.nom_entreprise}
                {shop.ville ? ` • ${shop.ville}` : ""}
              </Link>
            )}
            <Button
              className="mt-auto w-full bg-[hsl(var(--whatsapp))] text-white hover:bg-[hsl(var(--whatsapp))/0.9] md:mt-10"
              onClick={handleWhatsApp}
              disabled={!shop?.whatsapp_num}
            >
              <MessageCircle className="mr-2 h-4 w-4" />
              Commander sur WhatsApp
            </Button>
            <ShareButtons
              className="mt-4 justify-center"
              url={`${DUKACOM_SITE_URL}/produit/${encodeURIComponent(product.id_produit ?? "")}`}
              title={`${product.titre} — ${product.prix_kmf.toLocaleString("fr-FR")} KMF sur DukaCom`}
            />
          </CardContent>
        </div>
      </Card>
    </main>
  );
}
