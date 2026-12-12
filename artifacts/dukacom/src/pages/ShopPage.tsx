import { useEffect, useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  EntrepriseDoc,
  getEntreprise,
  getPublicProductsForEntreprise,
  isEntrepriseSubscriptionActive,
  ProduitDoc,
} from "@/lib/firestore-helpers";
import {
  buildProductOrderWhatsAppUrl,
  buildCartOrderWhatsAppUrl,
  buildCartOrderMessage,
  buildDevisWhatsAppUrl,
  type LignePanier,
} from "@/lib/whatsapp";
import { partagerAvecPhotos } from "@/lib/partage-images";
import { useSubscriptionClock } from "@/hooks/use-subscription-clock";
import SubscriptionUnavailable from "@/components/SubscriptionUnavailable";
import ShopReviews from "@/components/shop/ShopReviews";
import ShareButtons from "@/components/shop/ShareButtons";
import { DUKACOM_SITE_URL } from "@/lib/whatsapp";

const KMF = (n: number) => n.toLocaleString("fr-FR");

export default function ShopPage() {
  const [, params] = useRoute("/boutique/:id");
  const { toast } = useToast();
  const [entreprise, setEntreprise] = useState<EntrepriseDoc | null>(null);
  const [produits, setProduits] = useState<ProduitDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const now = useSubscriptionClock(entreprise ? [entreprise] : []);

  // Panier : map productId → quantité
  const [panier, setPanier] = useState<Record<string, number>>({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  // Recherche interne à la boutique (filtre par nom dans les rayons)
  const [rechercheBoutique, setRechercheBoutique] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadShop() {
      setLoading(true);
      setNotFound(false);
      setEntreprise(null);
      setProduits([]);
      setPanier({});

      if (!params?.id) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      try {
        const ent = await getEntreprise(params.id);
        if (!ent) {
          if (!cancelled) setNotFound(true);
          return;
        }

        if (cancelled) return;
        setEntreprise(ent);
        if (!isEntrepriseSubscriptionActive(ent)) return;

        const prods = await getPublicProductsForEntreprise(ent);
        if (!cancelled) {
          setEntreprise(ent);
          setProduits(prods);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          toast({
            title: "Erreur",
            description: "Impossible de charger la vitrine de cette boutique.",
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadShop();
    return () => {
      cancelled = true;
    };
  }, [params?.id, toast]);

  // ─── Actions panier ────────────────────────────────────────────────────────
  const addToCart = (produit: ProduitDoc) => {
    if (!produit.id_produit) return;
    setPanier((prev) => ({
      ...prev,
      [produit.id_produit!]: (prev[produit.id_produit!] || 0) + 1,
    }));
    toast({
      title: "Ajouté au panier",
      description: produit.titre,
    });
  };

  const setQty = (id: string, qty: number) => {
    setPanier((prev) => {
      const next = { ...prev };
      if (qty <= 0) {
        delete next[id];
      } else {
        next[id] = qty;
      }
      return next;
    });
  };

  const removeFromCart = (id: string) => {
    setPanier((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const clearCart = () => setPanier({});

  // Lignes du panier résolues avec les objets produits
  const lignesPanier: LignePanier[] = useMemo(() => {
    return Object.entries(panier)
      .map(([id, qte]) => {
        const p = produits.find((pr) => pr.id_produit === id);
        return p ? { produit: p, quantite: qte } : null;
      })
      .filter((l): l is LignePanier => l !== null);
  }, [panier, produits]);

  const nbArticles = lignesPanier.reduce((s, l) => s + l.quantite, 0);
  const totalPanier = lignesPanier.reduce(
    (s, l) => s + l.produit.prix_kmf * l.quantite,
    0,
  );

  // Produits filtrés par la recherche interne, puis groupés par rayon.
  // Rayon = champ `rayon` du produit, fallback sur `categorie`, fallback "Divers".
  const rayonsGroupes = useMemo(() => {
    const q = rechercheBoutique.trim().toLocaleLowerCase("fr");
    const filtres = q
      ? produits.filter((p) =>
          [p.titre, p.description, p.rayon || "", p.categorie || ""]
            .join(" ")
            .toLocaleLowerCase("fr")
            .includes(q),
        )
      : produits;

    const groupes: Record<string, typeof produits> = {};
    filtres.forEach((p) => {
      const rayon = (p.rayon || p.categorie || "Divers").trim() || "Divers";
      if (!groupes[rayon]) groupes[rayon] = [];
      groupes[rayon].push(p);
    });
    // Trie les rayons par ordre alphabétique français.
    return Object.entries(groupes)
      .map(([nom, prods]) => ({ nom, prods }))
      .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  }, [produits, rechercheBoutique]);

  const handleCommanderPanierWhatsApp = async () => {
    if (!entreprise?.whatsapp_num || lignesPanier.length === 0) return;
    const fallbackUrl = buildCartOrderWhatsAppUrl(
      entreprise.whatsapp_num,
      lignesPanier,
      entreprise.nom_entreprise,
    );
    const texte = buildCartOrderMessage(lignesPanier, entreprise.nom_entreprise);
    const images = lignesPanier
      .filter((l) => l.produit.image_url)
      .map((l) => ({ url: l.produit.image_url, nom: l.produit.titre }));
    toast({ title: "Préparation de la commande…", description: "Récupération des photos des produits." });
    const statut = await partagerAvecPhotos({ texte, images, fallbackUrl });
    if (statut === "partage-avec-photos") {
      toast({ title: "Commande envoyée", description: "Les photos sont jointes dans WhatsApp." });
    } else if (statut === "annule") {
      // L'utilisateur a fermé la feuille : pas de toast.
    } else if (statut === "partage-texte-seul") {
      toast({ title: "Commande envoyée (texte)", description: "Les photos n'ont pas pu être jointes — le texte a été partagé." });
    } else {
      toast({ title: "Lien WhatsApp ouvert", description: "Photos non supportées sur cet appareil — liens dans le message." });
    }
  };

  const handleCommanderUniteWhatsApp = async (produit: ProduitDoc) => {
    if (!entreprise?.whatsapp_num) return;
    const fallbackUrl = buildProductOrderWhatsAppUrl(entreprise.whatsapp_num, produit);
    const prix = produit.prix_kmf.toLocaleString("fr-FR");
    const texte = `Bonjour, je souhaite commander : ${produit.titre} (${prix} KMF).\n\nVoir le produit : ${DUKACOM_SITE_URL}/produit/${encodeURIComponent(produit.id_produit ?? "")}`;
    const images = produit.image_url ? [{ url: produit.image_url, nom: produit.titre }] : [];
    const statut = await partagerAvecPhotos({ texte, images, fallbackUrl });
    if (statut === "partage-avec-photos") {
      toast({ title: "Commande envoyée", description: "La photo est jointe dans WhatsApp." });
    } else if (statut === "fallback-wa-me") {
      toast({ title: "Lien WhatsApp ouvert", description: "Photo non supportée sur cet appareil — lien dans le message." });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !entreprise) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <Store className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-2xl font-bold mb-2">Boutique introuvable</h1>
        <p className="text-muted-foreground mb-6">
          Cette boutique n’existe pas ou n’est plus disponible.
        </p>
        <Button asChild>
          <Link href="/">Retour au catalogue</Link>
        </Button>
      </div>
    );
  }

  if (!isEntrepriseSubscriptionActive(entreprise, now)) {
    return <SubscriptionUnavailable />;
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      <main className="container mx-auto px-4 py-8">
        <Button variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour au catalogue
          </Link>
        </Button>

        <Card className="overflow-hidden mb-8">
          <div className="bg-primary px-6 py-8 md:px-10 md:py-10 text-primary-foreground">
            <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
              <div className="w-28 h-28 rounded-2xl overflow-hidden bg-background/20 border border-primary-foreground/20 shrink-0 flex items-center justify-center">
                {entreprise.logo_url ? (
                  <img
                    src={entreprise.logo_url}
                    alt={`Logo de ${entreprise.nom_entreprise}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Store className="w-12 h-12 opacity-70" />
                )}
              </div>
              <div className="space-y-3">
                <p className="text-sm uppercase tracking-wider opacity-75">Vitrine boutique</p>
                <h1 className="text-3xl md:text-4xl font-bold flex items-center flex-wrap gap-2">
                  {entreprise.nom_entreprise}
                  {entreprise.verifie && (
                    <Badge className="bg-green-500 text-white hover:bg-green-500">
                      <BadgeCheck className="w-4 h-4 mr-1" />
                      Vérifiée
                    </Badge>
                  )}
                </h1>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-primary-foreground/85">
                  <span className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    {entreprise.adresse || entreprise.ville}
                  </span>
                  {entreprise.adresse && entreprise.ville && (
                    <span className="opacity-80">{entreprise.ville}</span>
                  )}
                  {entreprise.categorie && (
                    <span className="flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      {entreprise.categorie}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <CardContent className="p-6 flex flex-wrap gap-3 items-center justify-between">
            <p className="text-muted-foreground max-w-3xl">{entreprise.description}</p>
            <div className="flex flex-wrap gap-2 shrink-0">
              {entreprise.whatsapp_num && (
                <Button
                  asChild
                  className="bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white"
                >
                  <a
                    href={`https://wa.me/${entreprise.whatsapp_num.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    WhatsApp
                  </a>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link href={`/boutique/${entreprise.id_entreprise}/catalogue`}>
                  <Printer className="w-4 h-4 mr-2" />
                  Catalogue imprimable
                </Link>
              </Button>
              {entreprise.whatsapp_num && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const url = buildDevisWhatsAppUrl({
                      phoneNumber: entreprise.whatsapp_num,
                      shopName: entreprise.nom_entreprise,
                      ville: entreprise.ville,
                    });
                    window.open(url, "_blank", "noopener,noreferrer");
                  }}
                >
                  <Briefcase className="w-4 h-4 mr-2" />
                  Demander un devis
                </Button>
              )}
              {entreprise.email_contact && (
                <Button variant="outline" asChild>
                  <a href={`mailto:${entreprise.email_contact}`}>
                    <Mail className="w-4 h-4 mr-2" />
                    Email
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl font-bold">Catalogue de la boutique</h2>
            <p className="text-muted-foreground">
              {produits.length} produit{produits.length === 1 ? "" : "s"} disponible{produits.length === 1 ? "" : "s"}{rayonsGroupes.length > 1 ? ` · ${rayonsGroupes.length} rayons` : ""} — sélectionnez plusieurs articles et commandez en une fois sur WhatsApp.
            </p>
          </div>
          {/* Mini recherche interne à la boutique */}
          {produits.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={rechercheBoutique}
                onChange={(e) => setRechercheBoutique(e.target.value)}
                placeholder="Rechercher dans la boutique…"
                className="pl-9"
                aria-label="Rechercher dans la boutique"
              />
            </div>
          )}
        </div>

        {produits.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <Store className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Cette boutique n’a pas encore ajouté de produits.</p>
            </CardContent>
          </Card>
        ) : rayonsGroupes.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium text-foreground">Aucun produit ne correspond à « {rechercheBoutique} »</p>
              <Button variant="outline" className="mt-4" onClick={() => setRechercheBoutique("")}>
                Effacer la recherche
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-10 pb-28">
            {rayonsGroupes.map(({ nom, prods }) => (
              <section key={nom}>
                <div className="flex items-center gap-2 mb-4">
                  <Tag className="h-5 w-5 text-primary" />
                  <h3 className="text-xl font-bold">{nom}</h3>
                  <span className="text-sm text-muted-foreground">({prods.length})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {prods.map((produit) => {
                    const inCart = produit.id_produit ? (panier[produit.id_produit] || 0) : 0;
                    return (
                      <Card key={produit.id_produit} className="overflow-hidden flex flex-col">
                        <div className="aspect-square bg-muted">
                          <img
                            src={produit.image_url}
                            alt={produit.titre}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                        <CardHeader className="p-4 pb-2">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-semibold line-clamp-2">{produit.titre}</h3>
                            <span className="font-bold text-primary whitespace-nowrap">
                              {KMF(produit.prix_kmf)} KMF
                            </span>
                          </div>
                        </CardHeader>
                        <CardContent className="p-4 pt-0 flex-1 flex flex-col">
                          <p className="text-sm text-muted-foreground line-clamp-3 mb-4">
                            {produit.description}
                          </p>
                          {produit.categorie && (
                            <span className="inline-block self-start px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded-md mb-4">
                              {produit.categorie}
                            </span>
                          )}
                          {inCart > 0 ? (
                            <div className="mt-auto space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={`Retirer une ${produit.titre} du panier`}
                                  onClick={() => produit.id_produit && setQty(produit.id_produit, inCart - 1)}
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <Badge variant="secondary" className="text-sm">
                                  {inCart} dans le panier
                                </Badge>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-9 w-9"
                                  aria-label={`Ajouter une ${produit.titre} au panier`}
                                  onClick={() => setQty(produit.id_produit!, inCart + 1)}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full text-muted-foreground"
                                onClick={() => produit.id_produit && handleCommanderUniteWhatsApp(produit)}
                                disabled={!entreprise.whatsapp_num}
                              >
                                <MessageCircle className="w-4 h-4 mr-2" />
                                Commander juste celui-ci
                              </Button>
                            </div>
                          ) : (
                            <div className="mt-auto flex flex-col gap-2">
                              <Button
                                className="w-full bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white"
                                onClick={() => addToCart(produit)}
                                disabled={!entreprise.whatsapp_num}
                              >
                                <ShoppingCart className="w-4 h-4 mr-2" />
                                Ajouter au panier
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full text-muted-foreground"
                                onClick={() => handleCommanderUniteWhatsApp(produit)}
                                disabled={!entreprise.whatsapp_num}
                              >
                                <MessageCircle className="w-4 h-4 mr-2" />
                                Commander juste celui-ci
                              </Button>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Partage + avis */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 mt-8">
          <Card>
            <CardContent className="p-5">
              <h3 className="font-semibold mb-3">Partager cette boutique</h3>
              <ShareButtons
                url={`${DUKACOM_SITE_URL}/boutique/${encodeURIComponent(entreprise.id_entreprise!)}`}
                title={`Découvrez ${entreprise.nom_entreprise} sur DukaCom`}
              />
            </CardContent>
          </Card>
          <ShopReviews entrepriseId={entreprise.id_entreprise!} />
        </div>
      </main>

      {/* Barre panier flottante */}
      {nbArticles > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shadow-lg">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <button
              type="button"
              className="flex items-center gap-3 text-left flex-1 min-w-0"
              onClick={() => setIsCartOpen(true)}
            >
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--whatsapp))/0.15] text-[hsl(var(--whatsapp))]">
                <ShoppingCart className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
                  {nbArticles}
                </span>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  {nbArticles} article{nbArticles === 1 ? "" : "s"}
                </span>
                <span className="block text-sm text-muted-foreground">
                  Total : <span className="font-semibold text-foreground">{KMF(totalPanier)} KMF</span>
                </span>
              </span>
            </button>
            <Button
              className="bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white shrink-0"
              onClick={() => setIsCartOpen(true)}
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              Commander
            </Button>
          </div>
        </div>
      )}

      {/* Modale panier */}
      <Dialog open={isCartOpen} onOpenChange={setIsCartOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" />
              Mon panier
            </DialogTitle>
            <DialogDescription>
              Vérifiez vos articles puis envoyez la commande complète sur WhatsApp à {entreprise.nom_entreprise}.
            </DialogDescription>
          </DialogHeader>

          {lignesPanier.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>Votre panier est vide.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[50vh] overflow-y-auto">
              {lignesPanier.map(({ produit, quantite }) => (
                <div
                  key={produit.id_produit}
                  className="flex items-center gap-3 rounded-lg border p-2"
                >
                  <img
                    src={produit.image_url}
                    alt={produit.titre}
                    className="h-12 w-12 rounded-md object-cover"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm line-clamp-1">{produit.titre}</p>
                    <p className="text-xs text-muted-foreground">
                      {KMF(produit.prix_kmf)} KMF × {quantite} ={" "}
                      <span className="font-semibold text-foreground">
                        {KMF(produit.prix_kmf * quantite)} KMF
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Diminuer"
                      onClick={() => produit.id_produit && setQty(produit.id_produit, quantite - 1)}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-6 text-center text-sm font-medium tabular-nums">{quantite}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Augmenter"
                      onClick={() => produit.id_produit && setQty(produit.id_produit, quantite + 1)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      aria-label="Retirer du panier"
                      onClick={() => produit.id_produit && removeFromCart(produit.id_produit)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {lignesPanier.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
                <span className="text-sm text-muted-foreground">Total de la commande</span>
                <span className="text-lg font-bold text-primary">{KMF(totalPanier)} KMF</span>
              </div>
              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button
                  className="w-full bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white"
                  onClick={() => {
                    handleCommanderPanierWhatsApp();
                  }}
                  disabled={!entreprise.whatsapp_num}
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Envoyer la commande sur WhatsApp
                </Button>
                <Button variant="outline" className="w-full" onClick={clearCart}>
                  <X className="w-4 h-4 mr-2" />
                  Vider le panier
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
