import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  BadgeCheck,
  Loader2,
  MapPin,
  Search,
  Store,
  Tag,
  Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  EntrepriseDoc,
  ProduitDoc,
  getAllEntreprises,
  getActiveProducts,
  isEntrepriseSubscriptionActive,
} from "@/lib/firestore-helpers";
import { useSubscriptionClock } from "@/hooks/use-subscription-clock";

// Villes des Comores regroupées par île.
const ILES: Array<{ nom: string; villes: string[] }> = [
  { nom: "Ngazidja (Grande Comore)", villes: ["Moroni", "Mitsamiouli", "Mitsoudjé", "Bandamaji", "Ntsoudjini"] },
  { nom: "Ndzuwani (Anjouan)", villes: ["Mutsamudu", "Domoni", "Ouani", "Sima"] },
  { nom: "Mwali (Mohéli)", villes: ["Fomboni"] },
];

const CATEGORIES = ["Alimentation", "Vêtements", "Électronique", "Meubles", "Santé & Beauté", "Agriculture", "Construction", "Services", "Automobile", "Divers"];

export default function Boutiques() {
  const { toast } = useToast();
  const [entreprises, setEntreprises] = useState<EntrepriseDoc[]>([]);
  const [produits, setProduits] = useState<ProduitDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const now = useSubscriptionClock(entreprises);

  const [recherche, setRecherche] = useState("");
  const [ville, setVille] = useState("Toutes");
  const [categorie, setCategorie] = useState("Toutes");

  useEffect(() => {
    async function load() {
      try {
        const [entData, prodData] = await Promise.all([
          getAllEntreprises(),
          getActiveProducts(),
        ]);
        setEntreprises(entData);
        setProduits(prodData);
      } catch (err) {
        console.error(err);
        toast({ title: "Erreur", description: "Impossible de charger les boutiques.", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [toast]);

  // Compte de produits par entreprise
  const countByEnt = useMemo(() => {
    const m: Record<string, number> = {};
    produits.forEach((p) => {
      m[p.id_entreprise_fk] = (m[p.id_entreprise_fk] || 0) + 1;
    });
    return m;
  }, [produits]);

  // Boutiques actives uniquement
  const actives = useMemo(
    () => entreprises.filter((e) => isEntrepriseSubscriptionActive(e, now) && e.id_entreprise),
    [entreprises, now],
  );

  const villesActives = useMemo(() => {
    const set = new Set<string>();
    actives.forEach((e) => e.ville && set.add(e.ville));
    return Array.from(set).sort();
  }, [actives]);

  const filtrees = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr");
    return actives.filter((e) => {
      if (ville !== "Toutes" && e.ville !== ville) return false;
      if (categorie !== "Toutes" && e.categorie !== categorie) return false;
      if (q) {
        const hay = [e.nom_entreprise, e.description, e.ville, e.categorie || ""].join(" ").toLocaleLowerCase("fr");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [actives, recherche, ville, categorie]);

  // Compte de boutiques par ville (pour la section îles)
  const countByVille = useMemo(() => {
    const m: Record<string, number> = {};
    actives.forEach((e) => {
      if (e.ville) m[e.ville] = (m[e.ville] || 0) + 1;
    });
    return m;
  }, [actives]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8">
        <Button variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour à l'accueil
          </Link>
        </Button>

        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
            <Store className="h-9 w-9 text-primary" />
            Boutiques des Comores
          </h1>
          <p className="text-muted-foreground mt-2">
            {actives.length} boutique{actives.length === 1 ? "" : "s"} active{actives.length === 1 ? "" : "s"} · {produits.length} produits · {villesActives.length} villes
          </p>
        </header>

        {/* Section îles */}
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Par île
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ILES.map((ile) => {
              const boutiquesIle = actives.filter((e) => ile.villes.includes(e.ville));
              return (
                <Card key={ile.nom} className="overflow-hidden">
                  <CardContent className="p-5">
                    <h3 className="font-semibold text-lg">{ile.nom}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {boutiquesIle.length} boutique{boutiquesIle.length === 1 ? "" : "s"}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {ile.villes.map((v) => {
                        const n = countByVille[v] || 0;
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setVille(v)}
                            className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                              ville === v
                                ? "bg-primary text-primary-foreground border-primary"
                                : n > 0
                                  ? "bg-primary/5 text-primary border-primary/20 hover:bg-primary/10"
                                  : "bg-muted text-muted-foreground border-border"
                            }`}
                          >
                            {v} {n > 0 && `(${n})`}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Filtres */}
        <section className="mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher une boutique…"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={categorie} onValueChange={setCategorie}>
              <SelectTrigger>
                <Tag className="w-4 h-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Toutes">Toutes les catégories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={ville} onValueChange={setVille}>
              <SelectTrigger>
                <MapPin className="w-4 h-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="Ville" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Toutes">Toutes les villes</SelectItem>
                {villesActives.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </section>

        {/* Grille des boutiques */}
        {filtrees.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <Store className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-medium text-foreground">Aucune boutique trouvée</p>
              <p className="mt-1 mb-4">Essayez d'élargir vos filtres.</p>
              <Button variant="outline" onClick={() => { setRecherche(""); setVille("Toutes"); setCategorie("Toutes"); }}>
                Réinitialiser les filtres
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filtrees.map((ent) => {
              const count = countByEnt[ent.id_entreprise!] || 0;
              return (
                <Link key={ent.id_entreprise} href={`/boutique/${ent.id_entreprise}`} className="group">
                  <Card className="overflow-hidden h-full transition-all hover:shadow-lg hover:border-primary/40">
                    <div className="relative h-32 bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                      <div className="h-20 w-20 rounded-2xl overflow-hidden bg-background border-2 border-background shadow-md">
                        {ent.logo_url ? (
                          <img src={ent.logo_url} alt={ent.nom_entreprise} className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Store className="h-8 w-8 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                      {ent.verifie && (
                        <Badge className="absolute top-3 right-3 bg-green-600 text-white hover:bg-green-600">
                          <BadgeCheck className="w-3 h-3 mr-1" />
                          Vérifiée
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold line-clamp-1 group-hover:text-primary transition-colors">{ent.nom_entreprise}</h3>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                        <MapPin className="w-3 h-3" /> {ent.ville}
                        {ent.adresse && <span className="truncate">· {ent.adresse}</span>}
                      </p>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-2 min-h-[2.5rem]">{ent.description}</p>
                      <div className="flex items-center justify-between mt-3">
                        {ent.categorie ? (
                          <Badge variant="secondary" className="text-xs">{ent.categorie}</Badge>
                        ) : <span />}
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Package className="w-3 h-3" /> {count} produit{count === 1 ? "" : "s"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
