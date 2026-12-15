import { useState, useEffect, useMemo } from "react";
import { Link } from "wouter";
import {
  Search,
  MapPin,
  Tag,
  MessageCircle,
  Store,
  ShoppingBasket,
  Shirt,
  Smartphone,
  Sofa,
  HeartPulse,
  Sprout,
  Hammer,
  Briefcase,
  Car,
  Package,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Users,
  Sparkles,
  Quote,
  PhoneCall,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  getActiveProducts,
  ProduitDoc,
  getAllEntreprises,
  EntrepriseDoc,
  isEntrepriseSubscriptionActive,
} from "@/lib/firestore-helpers";
import { useToast } from "@/hooks/use-toast";
import { buildProductOrderWhatsAppUrl } from "@/lib/whatsapp";
import { useSubscriptionClock } from "@/hooks/use-subscription-clock";
import FavoriteButton from "@/components/shop/FavoriteButton";

const VILLES = ["Moroni", "Mutsamudu", "Fomboni", "Domoni", "Sima", "Ouani", "Mitsoudjé", "Mitsamiouli", "Bandamaji", "Ntsoudjini"];

const CATEGORIES: Array<{ nom: string; icon: typeof Package; couleur: string }> = [
  { nom: "Alimentation", icon: ShoppingBasket, couleur: "bg-orange-500/10 text-orange-600" },
  { nom: "Vêtements", icon: Shirt, couleur: "bg-pink-500/10 text-pink-600" },
  { nom: "Électronique", icon: Smartphone, couleur: "bg-blue-500/10 text-blue-600" },
  { nom: "Meubles", icon: Sofa, couleur: "bg-amber-500/10 text-amber-700" },
  { nom: "Santé & Beauté", icon: HeartPulse, couleur: "bg-red-500/10 text-red-600" },
  { nom: "Agriculture", icon: Sprout, couleur: "bg-green-600/10 text-green-700" },
  { nom: "Construction", icon: Hammer, couleur: "bg-stone-500/10 text-stone-700" },
  { nom: "Services", icon: Briefcase, couleur: "bg-indigo-500/10 text-indigo-600" },
  { nom: "Automobile", icon: Car, couleur: "bg-cyan-500/10 text-cyan-600" },
  { nom: "Divers", icon: Package, couleur: "bg-slate-500/10 text-slate-600" },
];

const KMF = (n: number) => n.toLocaleString("fr-FR");

export default function Home() {
  const [produits, setProduits] = useState<ProduitDoc[]>([]);
  const [entreprises, setEntreprises] = useState<Record<string, EntrepriseDoc>>({});
  const [loading, setLoading] = useState(true);
  const now = useSubscriptionClock(Object.values(entreprises));

  const [search, setSearch] = useState("");
  const [ville, setVille] = useState("Toutes");
  const [categorie, setCategorie] = useState("Toutes");
  const { toast } = useToast();

  useEffect(() => {
    async function loadData() {
      try {
        const [prodData, entData] = await Promise.all([
          getActiveProducts(),
          getAllEntreprises(),
        ]);

        const entMap: Record<string, EntrepriseDoc> = {};
        entData.forEach((e) => {
          if (e.id_entreprise) entMap[e.id_entreprise] = e;
        });

        setProduits(prodData);
        setEntreprises(entMap);
      } catch (err) {
        console.error(err);
        toast({ title: "Erreur", description: "Impossible de charger le catalogue.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [toast]);

  // ─── Données dérivées (stats, boutiques actives, catégories) ───────────────
  const activeEntreprises = useMemo(() => {
    return Object.values(entreprises).filter((e) =>
      isEntrepriseSubscriptionActive(e, now),
    );
  }, [entreprises, now]);

  // Compte de produits par entreprise (pour classer les boutiques vedettes)
  const productCountByEnt = useMemo(() => {
    const map: Record<string, number> = {};
    produits.forEach((p) => {
      if (isEntrepriseSubscriptionActive(entreprises[p.id_entreprise_fk], now)) {
        map[p.id_entreprise_fk] = (map[p.id_entreprise_fk] || 0) + 1;
      }
    });
    return map;
  }, [produits, entreprises, now]);

  const boutiquesVedettes = useMemo(() => {
    return activeEntreprises
      .map((e) => ({ ent: e, count: productCountByEnt[e.id_entreprise!] || 0 }))
      .filter((b) => b.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [activeEntreprises, productCountByEnt]);

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    produits.forEach((p) => {
      if (!isEntrepriseSubscriptionActive(entreprises[p.id_entreprise_fk], now)) return;
      const c = p.categorie || "Divers";
      map[c] = (map[c] || 0) + 1;
    });
    return map;
  }, [produits, entreprises, now]);

  const villesActives = useMemo(() => {
    const set = new Set<string>();
    activeEntreprises.forEach((e) => e.ville && set.add(e.ville));
    return Array.from(set).sort();
  }, [activeEntreprises]);

  const stats = {
    boutiques: activeEntreprises.length,
    produits: produits.filter((p) =>
      isEntrepriseSubscriptionActive(entreprises[p.id_entreprise_fk], now),
    ).length,
    villes: villesActives.length,
  };

  // Produits filtrés pour la grille de parcours
  const filteredProduits = produits.filter((p) => {
    const ent = entreprises[p.id_entreprise_fk];
    if (!isEntrepriseSubscriptionActive(ent, now)) return false;

    if (search && !p.titre.toLowerCase().includes(search.toLowerCase()) && !p.description.toLowerCase().includes(search.toLowerCase())) return false;
    if (ville !== "Toutes" && ent.ville !== ville) return false;
    if (categorie !== "Toutes" && p.categorie !== categorie && ent.categorie !== categorie) return false;

    return true;
  });

  const handleWhatsApp = (p: ProduitDoc, ent: EntrepriseDoc) => {
    const url = buildProductOrderWhatsAppUrl(ent.whatsapp_num, p);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const scrollToProducts = () => {
    document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ─── HERO ───────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        {/* Décor lumineux */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[hsl(var(--whatsapp))] opacity-20 blur-3xl" />
          <div className="absolute top-40 -left-24 h-72 w-72 rounded-full bg-white opacity-10 blur-3xl" />
        </div>

        <div className="relative container mx-auto px-4 py-16 md:py-24 max-w-5xl text-center space-y-7">
          <Badge className="mx-auto bg-white/10 text-white border-white/20 hover:bg-white/15">
            <Sparkles className="w-3.5 h-3.5 mr-1" />
            La marketplace 100% comorienne
          </Badge>

          <h1 className="text-3xl md:text-6xl font-bold leading-[1.1] tracking-tight">
            Tout le commerce des Comores,
            <span className="block bg-gradient-to-r from-[hsl(var(--whatsapp))] to-emerald-300 bg-clip-text text-transparent">
              à portée de WhatsApp
            </span>
          </h1>

          <p className="text-primary-foreground/80 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed">
            Découvrez les produits des boutiques locales, comparez les prix,
            et commandez directement auprès du vendeur. Sans intermédiaire, sans frais.
          </p>

          {/* Barre de recherche principale */}
          <div className="bg-background rounded-2xl p-2 flex flex-col md:flex-row gap-2 shadow-2xl mt-8 text-foreground max-w-3xl mx-auto">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Que cherchez-vous ? (riz, téléphone, vêtements…)"
                className="pl-10 border-0 shadow-none focus-visible:ring-0 h-12 text-base"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (e.target.value && document.getElementById("catalogue") === null) return;
                  if (e.target.value) scrollToProducts();
                }}
                onKeyDown={(e) => e.key === "Enter" && scrollToProducts()}
              />
            </div>
            <div className="hidden md:block w-px bg-border my-2" />
            <div className="flex-1 min-w-[140px]">
              <Select value={categorie} onValueChange={(v) => { setCategorie(v); scrollToProducts(); }}>
                <SelectTrigger className="border-0 shadow-none focus:ring-0 h-12">
                  <Tag className="w-4 h-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Catégorie" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Toutes">Toutes les catégories</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.nom} value={c.nom}>{c.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="hidden md:block w-px bg-border my-2" />
            <div className="flex-1 min-w-[140px]">
              <Select value={ville} onValueChange={(v) => { setVille(v); scrollToProducts(); }}>
                <SelectTrigger className="border-0 shadow-none focus:ring-0 h-12">
                  <MapPin className="w-4 h-4 mr-2 text-muted-foreground" />
                  <SelectValue placeholder="Ville" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Toutes">Toutes les villes</SelectItem>
                  {(villesActives.length ? villesActives : VILLES).map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button size="lg" className="h-12 px-6" onClick={scrollToProducts}>
              <Search className="w-4 h-4 mr-2" />
              Chercher
            </Button>
          </div>

          {/* Stats en temps réel */}
          <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto pt-6">
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold flex items-center justify-center gap-1.5">
                <Store className="w-7 h-7 opacity-70" />
                {stats.boutiques}
              </div>
              <div className="text-xs md:text-sm text-primary-foreground/70 mt-1">Boutiques actives</div>
            </div>
            <div className="text-center border-x border-white/15">
              <div className="text-3xl md:text-4xl font-bold flex items-center justify-center gap-1.5">
                <Package className="w-7 h-7 opacity-70" />
                {stats.produits}
              </div>
              <div className="text-xs md:text-sm text-primary-foreground/70 mt-1">Produits en ligne</div>
            </div>
            <div className="text-center">
              <div className="text-3xl md:text-4xl font-bold flex items-center justify-center gap-1.5">
                <MapPin className="w-7 h-7 opacity-70" />
                {stats.villes}
              </div>
              <div className="text-xs md:text-sm text-primary-foreground/70 mt-1">Villes couvertes</div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── CATÉGORIES ─────────────────────────────────────────────────────── */}
      <section className="container mx-auto px-4 py-14">
        <div className="flex items-end justify-between mb-6 gap-4 flex-wrap">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold">Parcourez par catégorie</h2>
            <p className="text-muted-foreground mt-1">Trouvez exactement ce qu'il vous faut, parmi toute l'offre locale.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 md:gap-4">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const count = countsByCategory[cat.nom] || 0;
            return (
              <button
                key={cat.nom}
                type="button"
                onClick={() => {
                  setCategorie(cat.nom);
                  scrollToProducts();
                }}
                className="group flex flex-col items-center gap-2 rounded-xl border bg-card p-4 md:p-5 text-center transition-all hover:border-primary hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <span className={`flex h-12 w-12 items-center justify-center rounded-full ${cat.couleur} transition-transform group-hover:scale-110`}>
                  <Icon className="h-6 w-6" />
                </span>
                <span className="text-sm font-medium leading-tight">{cat.nom}</span>
                <span className="text-xs text-muted-foreground">{count} produit{count === 1 ? "" : "s"}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── BOUTIQUES VEDETTES ─────────────────────────────────────────────── */}
      {boutiquesVedettes.length > 0 && (
        <section className="bg-muted/40 py-14">
          <div className="container mx-auto px-4">
            <div className="flex items-end justify-between mb-6 gap-4 flex-wrap">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
                  <TrendingUp className="h-7 w-7 text-primary" />
                  Boutiques vedettes
                </h2>
                <p className="text-muted-foreground mt-1">Les boutiques les mieux garnies du moment.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {boutiquesVedettes.map(({ ent, count }) => (
                <Link
                  key={ent.id_entreprise}
                  href={`/boutique/${ent.id_entreprise}`}
                  className="group"
                >
                  <Card className="overflow-hidden h-full transition-all hover:shadow-lg hover:border-primary/40">
                    <div className="flex items-center gap-3 p-4">
                      <div className="h-14 w-14 rounded-xl overflow-hidden bg-muted border shrink-0">
                        {ent.logo_url ? (
                          <img src={ent.logo_url} alt={ent.nom_entreprise} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Store className="h-6 w-6 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold line-clamp-1 group-hover:text-primary transition-colors">{ent.nom_entreprise}</h3>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {ent.ville}
                        </p>
                      </div>
                    </div>
                    <CardContent className="p-4 pt-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{count} produit{count === 1 ? "" : "s"}</span>
                        {ent.categorie && (
                          <Badge variant="secondary" className="text-xs">{ent.categorie}</Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── CATALOGUE (recherche + grille produits) ────────────────────────── */}
      <section id="catalogue" className="container mx-auto px-4 py-14 flex-1 scroll-mt-16">
        <div className="flex items-end justify-between mb-6 gap-4 flex-wrap">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold">Produits disponibles</h2>
            <p className="text-muted-foreground mt-1">
              {!loading && `${filteredProduits.length} produit${filteredProduits.length === 1 ? "" : "s"} trouvé${filteredProduits.length === 1 ? "" : "s"}`}
              {categorie !== "Toutes" && ` · ${categorie}`}
              {ville !== "Toutes" && ` · ${ville}`}
            </p>
          </div>
          {(search || categorie !== "Toutes" || ville !== "Toutes") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setSearch(""); setCategorie("Toutes"); setVille("Toutes"); }}
            >
              Réinitialiser les filtres
            </Button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-48 bg-muted rounded-t-lg"></div>
                <CardHeader className="h-20 bg-muted/50"></CardHeader>
                <CardContent className="h-10 bg-muted/30"></CardContent>
              </Card>
            ))}
          </div>
        ) : filteredProduits.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <h3 className="text-xl font-semibold text-foreground mb-2">Aucun produit trouvé</h3>
            <p className="mb-4">Essayez de modifier vos filtres ou votre recherche.</p>
            <Button variant="outline" onClick={() => { setSearch(""); setCategorie("Toutes"); setVille("Toutes"); }}>
              Voir tous les produits
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredProduits.slice(0, 24).map((p) => {
              const ent = entreprises[p.id_entreprise_fk];
              return (
                <Card key={p.id_produit} className="flex flex-col overflow-hidden hover:shadow-lg transition-shadow relative">
                  <Link href={`/produit/${p.id_produit}`} className="relative aspect-square bg-muted block">
                    <img
                      src={p.image_url}
                      alt={p.titre}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {ent.logo_url && (
                      <div className="absolute top-2 left-2 w-9 h-9 rounded-full border-2 border-background overflow-hidden bg-background shadow">
                        <img src={ent.logo_url} alt={ent.nom_entreprise} className="w-full h-full object-cover" />
                      </div>
                    )}
                  </Link>
                  {p.id_produit && (
                    <div className="absolute top-2 right-2 z-10">
                      <FavoriteButton
                        product={{
                          id: p.id_produit,
                          titre: p.titre,
                          prix_kmf: p.prix_kmf,
                          image_url: p.image_url,
                          id_entreprise_fk: p.id_entreprise_fk,
                          categorie: p.categorie,
                        }}
                      />
                    </div>
                  )}
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-semibold text-base line-clamp-2 leading-tight">{p.titre}</h3>
                      <span className="font-bold text-primary whitespace-nowrap">{KMF(p.prix_kmf)} KMF</span>
                    </div>
                    <Link
                      href={`/boutique/${ent.id_entreprise}`}
                      className="text-sm text-muted-foreground line-clamp-1 flex items-center gap-1 hover:text-primary hover:underline"
                    >
                      <Store className="w-3 h-3 shrink-0" /> {ent.nom_entreprise} • {ent.ville}
                    </Link>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 flex-1">
                    {p.categorie && (
                      <span className="inline-block px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-md">
                        {p.categorie}
                      </span>
                    )}
                  </CardContent>
                  <CardFooter className="p-4 pt-0 gap-2">
                    <Button
                      className="flex-1 bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white"
                      onClick={() => handleWhatsApp(p, ent)}
                    >
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Commander
                    </Button>
                    <Button variant="outline" size="icon" asChild title="Voir le produit">
                      <Link href={`/produit/${p.id_produit}`}>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
        {filteredProduits.length > 24 && (
          <div className="text-center mt-8">
            <p className="text-sm text-muted-foreground mb-3">
              Affichage des 24 premiers produits sur {filteredProduits.length}. Affinez votre recherche pour voir plus.
            </p>
          </div>
        )}
      </section>

      {/* ─── COMMENT ÇA MARCHE ─────────────────────────────────────────────── */}
      <section className="bg-primary text-primary-foreground py-16">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold">Comment ça marche ?</h2>
            <p className="text-primary-foreground/70 mt-2">Commander en 3 étapes, sans inscription.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Search, titre: "1. Cherchez", texte: "Parcourez le catalogue par produit, catégorie ou ville. Comparez les prix en un coup d'œil." },
              { icon: MessageCircle, titre: "2. Contactez", texte: "Cliquez sur « Commander ». WhatsApp s'ouvre directement avec le bon produit pré-rempli." },
              { icon: CheckCircle2, titre: "3. Recevez", texte: "Concluez la livraison avec le vendeur. Paiement à la réception, comme d'habitude." },
            ].map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={i} className="text-center space-y-3">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
                    <Icon className="h-7 w-7" />
                  </div>
                  <h3 className="font-semibold text-lg">{step.titre}</h3>
                  <p className="text-sm text-primary-foreground/75 leading-relaxed">{step.texte}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── CTA VENDEUR ────────────────────────────────────────────────────── */}
      <section className="container mx-auto px-4 py-16">
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-[hsl(var(--whatsapp))] to-emerald-600 text-white">
          <CardContent className="p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex-1 space-y-3">
              <h2 className="text-2xl md:text-3xl font-bold">Vous avez une boutique aux Comores ?</h2>
              <p className="text-white/90 leading-relaxed max-w-xl">
                Rejoignez DukaCom et référencez vos produits gratuitement pendant 30 jours.
                Vos clients vous contactent directement sur WhatsApp, vous gardez 100 % de vos ventes.
              </p>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm pt-2">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> 30 jours d'essai offerts</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Vitrine en ligne en 5 min</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Suivi des ventes & stocks</li>
              </ul>
            </div>
            <Button size="lg" variant="secondary" asChild className="shrink-0">
              <Link href="/inscription">
                <Store className="w-4 h-4 mr-2" />
                Devenir vendeur
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* ─── TÉMOIGNAGE / CONFIANCE ─────────────────────────────────────────── */}
      <section className="bg-muted/40 py-14">
        <div className="container mx-auto px-4 max-w-3xl text-center space-y-4">
          <Quote className="h-10 w-10 mx-auto text-primary/30" />
          <p className="text-xl md:text-2xl font-medium leading-relaxed text-foreground">
            « DukaCom a transformé ma boutique. Mes clients voient mes produits en ligne et me contactent
            directement. J'ai doublé mes commandes en deux mois. »
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <div className="h-10 w-10 rounded-full bg-primary/15 flex items-center justify-center font-bold text-primary">Z</div>
            <div className="text-left">
              <p className="font-semibold text-sm">ZaChop, Moroni</p>
              <p className="text-xs text-muted-foreground">Boutique alimentaire</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─────────────────────────────────────────────────────────── */}
      <footer className="bg-primary text-primary-foreground/80 py-10 mt-auto">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Store className="h-6 w-6" />
                <span className="font-bold text-lg text-white">DukaCom</span>
              </div>
              <p className="text-sm leading-relaxed">
                La marketplace qui connecte les commerçants comoriens et leurs clients,
                directement sur WhatsApp.
              </p>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-white text-sm uppercase tracking-wider">Pour les acheteurs</p>
              <ul className="space-y-1.5 text-sm">
                <li><Link href="/" className="hover:text-white transition-colors">Rechercher un produit</Link></li>
                <li><Link href="/boutiques" className="hover:text-white transition-colors">Découvrir les boutiques</Link></li>
                <li><Link href="/favoris" className="hover:text-white transition-colors">Mes favoris</Link></li>
                <li><span className="opacity-70">Commande via WhatsApp</span></li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-white text-sm uppercase tracking-wider">Pour les vendeurs</p>
              <ul className="space-y-1.5 text-sm">
                <li><Link href="/inscription" className="hover:text-white transition-colors">Créer ma boutique</Link></li>
                <li><Link href="/connexion" className="hover:text-white transition-colors">Mon tableau de bord</Link></li>
                <li className="flex items-center gap-1.5"><PhoneCall className="w-3.5 h-3.5" /> Support vendeur</li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-white text-sm uppercase tracking-wider">Informations</p>
              <ul className="space-y-1.5 text-sm">
                <li><Link href="/faq" className="hover:text-white transition-colors">FAQ — Questions fréquentes</Link></li>
                <li><Link href="/cgu" className="hover:text-white transition-colors">Conditions d'utilisation</Link></li>
                <li><Link href="/confidentialite" className="hover:text-white transition-colors">Confidentialité</Link></li>
                <li><a href="https://wa.me/212657768653" target="_blank" rel="noreferrer" className="hover:text-white transition-colors flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5" /> Contacter DukaCom</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 mt-8 pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
            <p>© 2026 DukaCom — Réalisé aux Comores, pour les Comores.</p>
            <div className="flex items-center gap-4">
              <Users className="w-4 h-4" />
              <span>{stats.boutiques} boutiques · {stats.produits} produits · {stats.villes} villes</span>
            </div>
          </div>
        </div>
      </footer>
    {/* Bouton flottant Contacter DukaCom sur WhatsApp */}
    <a href="https://wa.me/212657768653" target="_blank" rel="noreferrer" className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[hsl(var(--whatsapp))] px-5 py-3 text-white font-medium shadow-lg hover:scale-105 transition-transform">
      <MessageCircle className="w-5 h-5" />
      Contacter DukaCom
    </a>
    </div>
  );
}
