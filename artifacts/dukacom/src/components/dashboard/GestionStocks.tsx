import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Minus,
  Package,
  PackageOpen,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ProduitDoc, updateProduit } from "@/lib/firestore-helpers";

const KMF = (value: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);

// Seuil en dessous duquel on affiche « STOCK FAIBLE ».
const SEUIL_STOCK_FAIBLE = 5;

type EtatStock = "rupture" | "faible" | "ok" | "illimite";

function etatStock(quantite: number | undefined): EtatStock {
  if (quantite === undefined || quantite === null) return "illimite";
  if (quantite <= 0) return "rupture";
  if (quantite < SEUIL_STOCK_FAIBLE) return "faible";
  return "ok";
}

interface GestionStocksProps {
  produits: ProduitDoc[];
  onAjouterProduit: () => void;
  // Remonte la nouvelle quantité au parent (Dashboard) pour que l'état
  // `produits` soit mis à jour et que l'UI reflète immédiatement le changement.
  onStockChange?: (id: string, nouvelleQuantite: number) => void;
}

export default function GestionStocks({ produits, onAjouterProduit, onStockChange }: GestionStocksProps) {
  const { toast } = useToast();
  const [recherche, setRecherche] = useState("");
  const [miseAJourId, setMiseAJourId] = useState<string | null>(null);
  const [filtreEtat, setFiltreEtat] = useState<EtatStock | "tous">("tous");

  const produitsFiltres = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr");
    return produits.filter((p) => {
      if (filtreEtat !== "tous" && etatStock(p.stock_quantite) !== filtreEtat) return false;
      if (!q) return true;
      return [p.titre, p.categorie || "", p.description]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(q);
    });
  }, [produits, recherche, filtreEtat]);

  const compteurs = useMemo(() => {
    const c = { rupture: 0, faible: 0, ok: 0, illimite: 0 };
    produits.forEach((p) => {
      c[etatStock(p.stock_quantite)] += 1;
    });
    return c;
  }, [produits]);

  const ajusterStock = async (produit: ProduitDoc, delta: number) => {
    if (!produit.id_produit) return;
    const stockActuel =
      typeof produit.stock_quantite === "number" ? produit.stock_quantite : 0;
    const nouveauStock = Math.max(0, stockActuel + delta);
    setMiseAJourId(produit.id_produit);
    try {
      await updateProduit(produit.id_produit, { stock_quantite: nouveauStock });
      onStockChange?.(produit.id_produit, nouveauStock);
      toast({
        title: "Stock mis à jour",
        description: `${produit.titre} : ${nouveauStock} unité${nouveauStock === 1 ? "" : "s"} en stock.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le stock.",
        variant: "destructive",
      });
    } finally {
      setMiseAJourId(null);
    }
  };

  const setStockDirectement = async (produit: ProduitDoc, valeur: string) => {
    if (!produit.id_produit) return;
    const n = parseInt(valeur, 10);
    if (!Number.isFinite(n) || n < 0) {
      toast({
        title: "Valeur invalide",
        description: "Saisissez un nombre entier positif.",
        variant: "destructive",
      });
      return;
    }
    setMiseAJourId(produit.id_produit);
    try {
      await updateProduit(produit.id_produit, { stock_quantite: n });
      onStockChange?.(produit.id_produit, n);
      toast({
        title: "Stock mis à jour",
        description: `${produit.titre} : ${n} unité${n === 1 ? "" : "s"} en stock.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le stock.",
        variant: "destructive",
      });
    } finally {
      setMiseAJourId(null);
    }
  };

  const renderBadge = (quantite: number | undefined) => {
    const etat = etatStock(quantite);
    if (etat === "rupture") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-red-700">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Rupture
        </span>
      );
    }
    if (etat === "faible") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-orange-700">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Stock faible
        </span>
      );
    }
    if (etat === "illimite") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          Illimité
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
        En stock
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Compteurs rapides */}
      <section
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        aria-label="Résumé des stocks"
      >
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden="true" />
              Ruptures
            </CardDescription>
            <CardTitle className="text-3xl text-red-600">{compteurs.rupture}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Produits épuisés</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-orange-500" aria-hidden="true" />
              Stocks faibles
            </CardDescription>
            <CardTitle className="text-3xl text-orange-500">{compteurs.faible}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Moins de {SEUIL_STOCK_FAIBLE} unités</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Package className="h-4 w-4 text-green-600" aria-hidden="true" />
              En stock
            </CardDescription>
            <CardTitle className="text-3xl text-green-600">{compteurs.ok}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{SEUIL_STOCK_FAIBLE}+ unités</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <PackageOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Stock illimité
            </CardDescription>
            <CardTitle className="text-3xl">{compteurs.illimite}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">Sans suivi de quantité</CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full space-y-2 sm:max-w-md">
            <CardTitle>Gestion des stocks</CardTitle>
            <CardDescription>
              {produitsFiltres.length} produit{produitsFiltres.length === 1 ? "" : "s"} — ajustez les quantités disponibles à la vente.
            </CardDescription>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un produit…"
                className="pl-9"
                aria-label="Rechercher un produit"
              />
            </div>
          </div>
          <Button onClick={onAjouterProduit}>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter un produit
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filtres par état */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1">
            {([
              { key: "tous", label: `Tous (${produits.length})` },
              { key: "rupture", label: `Ruptures (${compteurs.rupture})` },
              { key: "faible", label: `Stocks faibles (${compteurs.faible})` },
              { key: "ok", label: `En stock (${compteurs.ok})` },
              { key: "illimite", label: `Illimité (${compteurs.illimite})` },
            ] as const).map((opt) => (
              <Button
                key={opt.key}
                size="sm"
                variant={filtreEtat === opt.key ? "default" : "ghost"}
                className="h-7 px-3"
                onClick={() => setFiltreEtat(opt.key)}
              >
                {opt.label}
              </Button>
            ))}
          </div>

          {produits.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
              <Package className="mb-4 h-12 w-12 opacity-20" aria-hidden="true" />
              <h3 className="text-lg font-medium text-foreground">Aucun produit</h3>
              <p className="mb-6">Ajoutez votre premier produit pour suivre son stock.</p>
              <Button variant="outline" onClick={onAjouterProduit}>Ajouter un produit</Button>
            </div>
          ) : produitsFiltres.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
              <Search className="mb-4 h-10 w-10 opacity-30" aria-hidden="true" />
              <h3 className="text-lg font-medium text-foreground">Aucun résultat</h3>
              <p className="mb-5">Aucun produit ne correspond à « {recherche} ».</p>
              <Button variant="outline" onClick={() => { setRecherche(""); setFiltreEtat("tous"); }}>
                Effacer la recherche
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[72px]">Photo</TableHead>
                    <TableHead>Nom du produit</TableHead>
                    <TableHead className="text-right">Prix unitaire</TableHead>
                    <TableHead>État</TableHead>
                    <TableHead className="text-center">Quantité en stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {produitsFiltres.map((p) => {
                    const etat = etatStock(p.stock_quantite);
                    const enCours = miseAJourId === p.id_produit;
                    const quantite =
                      typeof p.stock_quantite === "number" ? p.stock_quantite : 0;
                    return (
                      <TableRow key={p.id_produit}>
                        <TableCell>
                          <div className="h-12 w-12 overflow-hidden rounded-md bg-muted">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.titre}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Package className="h-5 w-5 text-muted-foreground/40" aria-hidden="true" />
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium leading-tight">{p.titre}</div>
                          {p.categorie && (
                            <div className="text-xs text-muted-foreground">{p.categorie}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {KMF(p.prix_kmf)} KMF
                        </TableCell>
                        <TableCell>{renderBadge(p.stock_quantite)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Retirer une unité du stock de ${p.titre}`}
                              disabled={enCours}
                              onClick={() => ajusterStock(p, -1)}
                            >
                              {enCours ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Minus className="h-4 w-4" />
                              )}
                            </Button>
                            <Input
                              type="number"
                              min="0"
                              value={quantite}
                              disabled={enCours}
                              onChange={(e) => setStockDirectement(p, e.target.value)}
                              className="h-8 w-20 text-center tabular-nums"
                              aria-label={`Quantité en stock de ${p.titre}`}
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Ajouter une unité au stock de ${p.titre}`}
                              disabled={enCours}
                              onClick={() => ajusterStock(p, 1)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          {etat === "illimite" && (
                            <p className="mt-1 text-center text-xs text-muted-foreground">
                              Cliquez sur + pour activer le suivi de stock
                            </p>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
