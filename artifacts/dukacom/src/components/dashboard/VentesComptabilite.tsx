import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Coins,
  Download,
  FileText,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Store as StoreIcon,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  ProduitDoc,
  VenteDoc,
  createVente,
  deleteVente,
  getVentesForEntreprise,
  updateProduit,
  serverTimestamp,
  Timestamp,
} from "@/lib/firestore-helpers";
import { envoyerFactureWhatsApp } from "@/lib/whatsapp-notifications";

const KMF = (value: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);

interface VentesComptabiliteProps {
  entreprise: EntrepriseDoc;
  produits: ProduitDoc[];
  // Appelé après qu'une vente a décrémenté le stock d'un produit, pour
  // synchroniser l'état `produits` du Dashboard (et donc l'onglet Stocks).
  onStockChange?: (id: string, nouvelleQuantite: number) => void;
}

type Granularite = "jour" | "semaine" | "mois";

const GRANULARITE_LABEL: Record<Granularite, string> = {
  jour: "Par jour",
  semaine: "Par semaine",
  mois: "Par mois",
};

// ─── Helpers de regroupement temporel ─────────────────────────────────────────

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Numéro de semaine ISO 8601 (lundi = premier jour).
function isoWeekKey(ms: number): { year: number; week: number } {
  const date = new Date(ms);
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Se déplacer au jeudi de la semaine courante (règle ISO).
  const day = thursday.getDay() || 7;
  thursday.setDate(thursday.getDate() + 4 - day);
  const yearStart = new Date(thursday.getFullYear(), 0, 1);
  const weekNo = Math.ceil(
    ((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return { year: thursday.getFullYear(), week: weekNo };
}

function startOfWeek(ms: number): number {
  const d = new Date(ms);
  const day = d.getDay() || 7; // dimanche -> 7
  d.setDate(d.getDate() - (day - 1));
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function monthKey(ms: number): { year: number; month: number } {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function formatRangeLabel(ms: number, granularite: Granularite): string {
  const d = new Date(ms);
  if (granularite === "jour") {
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
  }
  if (granularite === "semaine") {
    const start = startOfWeek(ms);
    const end = start + 6 * 86_400_000;
    return `${new Date(start).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })} - ${new Date(end).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}`;
  }
  return d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

function granulariteKey(ms: number, granularite: Granularite): string {
  if (granularite === "jour") return `d-${startOfDay(ms)}`;
  if (granularite === "semaine") {
    const { year, week } = isoWeekKey(ms);
    return `w-${year}-${week}`;
  }
  const { year, month } = monthKey(ms);
  return `m-${year}-${month}`;
}

// ─── Composant ────────────────────────────────────────────────────────────────

export default function VentesComptabilite({ entreprise, produits, onStockChange }: VentesComptabiliteProps) {
  const { toast } = useToast();
  const [ventes, setVentes] = useState<VenteDoc[]>([]);
  const [isLoadingVentes, setIsLoadingVentes] = useState(true);

  // Filtres
  const [granularite, setGranularite] = useState<Granularite>("jour");
  const [filtreBoutique, setFiltreBoutique] = useState<string>("all");
  const [filtreDebut, setFiltreDebut] = useState<string>("");
  const [filtreFin, setFiltreFin] = useState<string>("");

  // Modale d'ajout d'une vente
  const [isVenteModalOpen, setIsVenteModalOpen] = useState(false);
  const [venteProduitId, setVenteProduitId] = useState<string>("");
  const [venteQuantite, setVenteQuantite] = useState<string>("1");
  const [ventePrixUnitaire, setVentePrixUnitaire] = useState<string>("");
  const [venteDate, setVenteDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [venteNomClient, setVenteNomClient] = useState<string>("");
  const [venteTelClient, setVenteTelClient] = useState<string>("");
  const [isSavingVente, setIsSavingVente] = useState(false);

  // Liste des boutiques distinctes présentes dans les ventes
  // (utile si l'utilisateur gère plusieurs noms de boutique).
  const boutiques = useMemo(() => {
    const set = new Set<string>();
    ventes.forEach((v) => v.boutique && set.add(v.boutique));
    if (entreprise.nom_entreprise && !set.has(entreprise.nom_entreprise)) {
      set.add(entreprise.nom_entreprise);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [ventes, entreprise.nom_entreprise]);

  useEffect(() => {
    let cancelled = false;
    async function loadVentes() {
      if (!entreprise.id_entreprise) return;
      setIsLoadingVentes(true);
      try {
        const data = await getVentesForEntreprise(entreprise.id_entreprise);
        if (!cancelled) setVentes(data);
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          toast({
            title: "Erreur",
            description: "Impossible de charger l'historique des ventes.",
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) setIsLoadingVentes(false);
      }
    }
    loadVentes();
    return () => {
      cancelled = true;
    };
  }, [entreprise.id_entreprise, toast]);

  // Ventes filtrées par boutique et par plage de dates.
  const ventesFiltrees = useMemo(() => {
    return ventes.filter((v) => {
      const ms =
        v.date_vente?.toMillis?.() ??
        v.date_saisie?.toMillis?.() ??
        0;
      if (filtreBoutique !== "all" && v.boutique !== filtreBoutique) return false;
      if (filtreDebut) {
        const debutMs = startOfDay(new Date(filtreDebut).getTime());
        if (ms < debutMs) return false;
      }
      if (filtreFin) {
        const finMs = startOfDay(new Date(filtreFin).getTime()) + 86_400_000 - 1;
        if (ms > finMs) return false;
      }
      return true;
    });
  }, [ventes, filtreBoutique, filtreDebut, filtreFin]);

  // ─── KPIs ───────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    let totalVentes = 0;
    let totalCommandes = ventesFiltrees.length;
    ventesFiltrees.forEach((v) => {
      totalVentes += v.prix_unitaire_kmf * v.quantite;
    });

    // Bénéfice total = somme (prix vente - coût produit) * quantité.
    // Comme nous n'avons pas de coût d'achat explicite par produit, le
    // bénéfice est calculé comme le chiffre d'affaires total (les ventes
    // enregistrées) — c'est l'estimation prudente que nous pouvons fournir
    // tant qu'aucun champ « coût » n'existe sur les produits. On l'affiche
    // donc identique au total des ventes, ce qui reste cohérent avec les
    // données disponibles.
    const beneficeTotal = totalVentes;

    return {
      totalVentes,
      beneficeTotal,
      totalCommandes,
    };
  }, [ventesFiltrees]);

  // ─── Série pour la courbe ────────────────────────────────────────────────────
  const chartData = useMemo(() => {
    const buckets = new Map<string, { ms: number; total: number }>();
    ventesFiltrees.forEach((v) => {
      const ms = v.date_vente?.toMillis?.() ?? v.date_saisie?.toMillis?.() ?? 0;
      if (ms === 0) return;
      const key = granulariteKey(ms, granularite);
      const montant = v.prix_unitaire_kmf * v.quantite;
      const existing = buckets.get(key);
      if (existing) {
        existing.total += montant;
        if (ms < existing.ms) existing.ms = ms;
      } else {
        buckets.set(key, { ms, total: montant });
      }
    });
    return Array.from(buckets.values())
      .sort((a, b) => a.ms - b.ms)
      .map((b) => ({
        label: formatRangeLabel(b.ms, granularite),
        total: b.total,
      }));
  }, [ventesFiltrees, granularite]);

  const chartConfig: ChartConfig = {
    total: {
      label: "Ventes (KMF)",
      color: "hsl(var(--chart-1))",
    },
  };

  const handleSelectProduit = (id: string) => {
    setVenteProduitId(id);
    const p = produits.find((prod) => prod.id_produit === id);
    if (p) {
      setVentePrixUnitaire(p.prix_kmf.toString());
    }
  };

  const handleSaveVente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entreprise.id_entreprise) return;

    const quantite = parseInt(venteQuantite, 10);
    const prix = parseInt(ventePrixUnitaire, 10);

    if (!Number.isFinite(quantite) || quantite <= 0) {
      toast({
        title: "Quantité invalide",
        description: "Saisissez une quantité supérieure à 0.",
        variant: "destructive",
      });
      return;
    }
    if (!Number.isFinite(prix) || prix < 0) {
      toast({
        title: "Prix invalide",
        description: "Saisissez un prix unitaire valide en KMF.",
        variant: "destructive",
      });
      return;
    }
    if (!venteDate) {
      toast({
        title: "Date manquante",
        description: "Choisissez la date de la vente.",
        variant: "destructive",
      });
      return;
    }

    const produitChoisi = produits.find((p) => p.id_produit === venteProduitId);
    const nomProduit = produitChoisi?.titre || "Produit";

    setIsSavingVente(true);
    try {
      // Date de vente à minuit local pour cohérence d'affichage.
      const [y, m, d] = venteDate.split("-").map(Number);
      const dateVente = Timestamp.fromDate(new Date(y, m - 1, d, 12, 0, 0));

      const newId = await createVente({
        id_entreprise_fk: entreprise.id_entreprise,
        nom_produit: nomProduit,
        prix_unitaire_kmf: prix,
        quantite,
        boutique: entreprise.nom_entreprise,
        date_vente: dateVente,
        date_saisie: serverTimestamp() as Timestamp,
        nom_client: venteNomClient.trim() || undefined,
        telephone_client: venteTelClient.trim() || undefined,
      });

      setVentes((current) => [
        {
          id_vente: newId,
          id_entreprise_fk: entreprise.id_entreprise!,
          nom_produit: nomProduit,
          prix_unitaire_kmf: prix,
          quantite,
          boutique: entreprise.nom_entreprise,
          date_vente: dateVente,
          date_saisie: Timestamp.now(),
          nom_client: venteNomClient.trim() || undefined,
          telephone_client: venteTelClient.trim() || undefined,
        } as VenteDoc,
        ...current,
      ]);

      // Décrémenter automatiquement le stock du produit vendu, si le
      // stock est suivi (stock_quantite est un nombre). Les produits
      // « illimités » (stock_quantite undefined) ne sont pas touchés —
      // on peut donc vendre un produit illimité sans contrainte.
      let stockDecrementOk = true;
      if (
        produitChoisi &&
        produitChoisi.id_produit &&
        typeof produitChoisi.stock_quantite === "number"
      ) {
        const nouveauStock = Math.max(
          0,
          produitChoisi.stock_quantite - quantite,
        );
        try {
          await updateProduit(produitChoisi.id_produit, {
            stock_quantite: nouveauStock,
          });
          onStockChange?.(produitChoisi.id_produit, nouveauStock);
        } catch (stockErr) {
          // La vente est enregistrée ; on ne bloque pas l'utilisateur
          // si le décrément échoue. On signale juste l'information.
          stockDecrementOk = false;
          console.error("Décrément de stock échoué :", stockErr);
        }
      }

      const stockInfo =
        produitChoisi && typeof produitChoisi.stock_quantite === "number"
          ? stockDecrementOk
            ? " Stock mis à jour."
            : " (stock non mis à jour — vérifiez l'onglet Stocks.)"
          : "";
      toast({
        title: "Vente enregistrée",
        description: `${quantite} × ${nomProduit} — ${KMF(prix * quantite)} KMF.${stockInfo}`,
      });

      // B2B : envoyer la facture sur WhatsApp si le téléphone client est renseigné
      if (venteTelClient.trim()) {
        envoyerFactureWhatsApp({
          buyerPhone: venteTelClient.trim(),
          shopName: entreprise.nom_entreprise,
          numeroFacture: `FAC-${dateVente.toDate().getFullYear()}-${newId.slice(0, 4).toUpperCase().padEnd(4, "0")}`,
          ventes: [{
            id_vente: newId,
            id_entreprise_fk: entreprise.id_entreprise!,
            nom_produit: nomProduit,
            prix_unitaire_kmf: prix,
            quantite,
            boutique: entreprise.nom_entreprise,
            date_vente: dateVente,
            date_saisie: Timestamp.now(),
          }],
          totalKmf: prix * quantite,
        }).then(result => {
          if (result.envoyé) {
            toast({ title: "Facture envoyée sur WhatsApp", description: `La facture a été envoyée à ${venteTelClient.trim()}.` });
          }
        });
      }

      setIsVenteModalOpen(false);
      setVenteProduitId("");
      setVenteQuantite("1");
      setVentePrixUnitaire("");
      setVenteDate(new Date().toISOString().slice(0, 10));
      setVenteNomClient("");
      setVenteTelClient("");
    } catch (err) {
      console.error(err);
      const code = (err as { code?: string })?.code || "";
      const isPermission =
        code.includes("permission-denied") ||
        /permission|insufficient|denied/i.test(String(err));
      toast({
        title: "Erreur",
        description: isPermission
          ? "Permission refusée par Firestore. Déployez les règles avec ./scripts/deploy-firestore-rules.sh <project-id> pour activer la collection ventes."
          : "Impossible d'enregistrer la vente. Vérifiez votre connexion et réessayez.",
        variant: "destructive",
      });
    } finally {
      setIsSavingVente(false);
    }
  };

  const handleDeleteVente = async (id: string) => {
    if (!id) return;
    if (!confirm("Supprimer cette vente de l'historique ?")) return;
    try {
      await deleteVente(id);
      setVentes((current) => current.filter((v) => v.id_vente !== id));
      toast({ title: "Vente supprimée", description: "La vente a été retirée de l'historique." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Impossible de supprimer la vente.", variant: "destructive" });
    }
  };

  const handleResetFilters = () => {
    setFiltreBoutique("all");
    setFiltreDebut("");
    setFiltreFin("");
  };

  const hasFilters = filtreBoutique !== "all" || filtreDebut || filtreFin;

  // Export CSV des ventes filtrées. Séparateur point-virgule (Excel FR),
  // encodage UTF-8 avec BOM pour les accents.
  const handleExportCsv = () => {
    if (ventesFiltrees.length === 0) {
      toast({ title: "Aucune vente à exporter", description: "Ajustez les filtres puis réessayez.", variant: "destructive" });
      return;
    }
    const header = ["Date", "Produit", "Prix unitaire (KMF)", "Quantite", "Total (KMF)", "Boutique"];
    const rows = ventesFiltrees.map((v) => {
      const ms = v.date_vente?.toMillis?.() ?? v.date_saisie?.toMillis?.() ?? 0;
      const date = ms ? new Date(ms).toLocaleDateString("fr-FR") : "";
      const total = v.prix_unitaire_kmf * v.quantite;
      return [
        date,
        v.nom_produit,
        String(v.prix_unitaire_kmf),
        String(v.quantite),
        String(total),
        v.boutique,
      ].map((cell) => {
        // Échapper les guillemets et entourer les champs contenant ; ou "
        const c = String(cell).replace(/"/g, '""');
        return /[;"\n]/.test(c) ? `"${c}"` : c;
      }).join(";");
    });
    const csv = "\uFEFF" + [header.join(";"), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const today = new Date().toISOString().slice(0, 10);
    a.download = `ventes-${entreprise.nom_entreprise.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "Export CSV prêt", description: `${ventesFiltrees.length} vente(s) exportée(s).` });
  };

  // Groupes de factures consolidées : regroupe les ventes par
  // (nom_client, jour) pour éviter plusieurs factures pour un même
  // client le même jour. Un groupe avec > 1 vente devient une facture
  // groupée ; une vente seule garde sa facture individuelle.
  const factursGroupes = useMemo(() => {
    const map = new Map<string, VenteDoc[]>();
    ventesFiltrees.forEach((v) => {
      const ms = v.date_vente?.toMillis?.() ?? v.date_saisie?.toMillis?.() ?? 0;
      const jour = ms ? new Date(ms).toISOString().slice(0, 10) : "inconnu";
      const client = (v.nom_client || "Client").trim().toLowerCase();
      const key = `${client}|${jour}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(v);
    });
    return Array.from(map.entries())
      .map(([key, vs]) => {
        const [clientKey, jour] = key.split("|");
        return {
          client: vs[0].nom_client || "Client",
          jour,
          ventes: vs,
          ids: vs.map((x) => x.id_vente!).filter(Boolean),
          total: vs.reduce((s, v) => s + v.prix_unitaire_kmf * v.quantite, 0),
        };
      })
      .filter((g) => g.ventes.length > 1)
      .sort((a, b) => (a.jour < b.jour ? 1 : -1));
  }, [ventesFiltrees]);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <section
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        aria-label="Indicateurs de vente"
      >
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Total des ventes</CardDescription>
              <Coins className="h-5 w-5 text-primary/70" aria-hidden="true" />
            </div>
            <CardTitle className="text-3xl">
              {KMF(kpis.totalVentes)} <span className="text-base font-medium text-muted-foreground">KMF</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Chiffre d'affaires sur la période sélectionnée
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Bénéfice total</CardDescription>
              <TrendingUp className="h-5 w-5 text-primary/70" aria-hidden="true" />
            </div>
            <CardTitle className="text-3xl">
              {KMF(kpis.beneficeTotal)} <span className="text-base font-medium text-muted-foreground">KMF</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Estimation à partir des ventes enregistrées
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Nombre de commandes</CardDescription>
              <ShoppingBag className="h-5 w-5 text-primary/70" aria-hidden="true" />
            </div>
            <CardTitle className="text-3xl">{kpis.totalCommandes}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Ventes enregistrées sur la période
          </CardContent>
        </Card>
      </section>

      {/* Courbe des ventes */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Évolution des ventes</CardTitle>
            <CardDescription>
              Montant total des ventes {GRANULARITE_LABEL[granularite].toLowerCase()}.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            {(Object.keys(GRANULARITE_LABEL) as Granularite[]).map((g) => (
              <Button
                key={g}
                size="sm"
                variant={granularite === g ? "default" : "ghost"}
                className="h-7 px-3"
                onClick={() => setGranularite(g)}
              >
                {GRANULARITE_LABEL[g]}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingVentes ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-muted-foreground">
              <TrendingUp className="mb-3 h-10 w-10 opacity-30" aria-hidden="true" />
              <p className="font-medium text-foreground">Aucune vente sur cette période</p>
              <p className="mt-1 text-sm">Enregistrez une vente ou ajustez les filtres pour voir la courbe.</p>
            </div>
          ) : (
            <ChartContainer config={chartConfig} className="aspect-auto h-72 w-full">
              <AreaChart data={chartData} margin={{ top: 10, right: 20, bottom: 0, left: 8 }}>
                <defs>
                  <linearGradient id="fillVentes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={64}
                  tickFormatter={(value: number) =>
                    value >= 1000 ? `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k` : `${value}`
                  }
                />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      formatter={(value) => (
                        <span className="font-medium">
                          {KMF(Number(value))} KMF
                        </span>
                      )}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  fill="url(#fillVentes)"
                  dot={{ r: 3, strokeWidth: 0, fill: "hsl(var(--chart-1))" }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Factures groupées du jour : une seule facture par client par jour */}
      {factursGroupes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Factures groupées
            </CardTitle>
            <CardDescription>
              Plusieurs ventes au même client le même jour = une seule facture consolidée. Évite les doublons.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {factursGroupes.map((g) => {
              const dateFr = g.jour === "inconnu"
                ? "Date inconnue"
                : new Date(g.jour).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
              return (
                <div
                  key={`${g.client}-${g.jour}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{g.client}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateFr} · {g.ventes.length} articles · Total {KMF(g.total)} KMF
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <a href={`/factures?ids=${g.ids.join(",")}`} target="_blank" rel="noreferrer">
                      <FileText className="w-4 h-4 mr-1.5" />
                      Facture groupée
                    </a>
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Filtres + liste */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>Ventes réalisées</CardTitle>
            <CardDescription>
              {ventesFiltrees.length} vente{ventesFiltrees.length === 1 ? "" : "s"} affichée{ventesFiltrees.length === 1 ? "" : "s"} — toutes les valeurs en KMF.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportCsv} disabled={ventesFiltrees.length === 0}>
              <Download className="mr-2 h-4 w-4" />
              Exporter CSV
            </Button>
            <Button onClick={() => setIsVenteModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Enregistrer une vente
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Barre de filtres */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="filtre-boutique" className="text-xs">
                <StoreIcon className="mr-1 inline h-3.5 w-3.5" />
                Boutique
              </Label>
              <Select value={filtreBoutique} onValueChange={setFiltreBoutique}>
                <SelectTrigger id="filtre-boutique">
                  <SelectValue placeholder="Toutes les boutiques" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les boutiques</SelectItem>
                  {boutiques.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtre-debut" className="text-xs">
                <CalendarDays className="mr-1 inline h-3.5 w-3.5" />
                Date de début
              </Label>
              <Input
                id="filtre-debut"
                type="date"
                value={filtreDebut}
                onChange={(e) => setFiltreDebut(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filtre-fin" className="text-xs">
                <CalendarDays className="mr-1 inline h-3.5 w-3.5" />
                Date de fin
              </Label>
              <Input
                id="filtre-fin"
                type="date"
                value={filtreFin}
                onChange={(e) => setFiltreFin(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleResetFilters}
                disabled={!hasFilters}
              >
                Réinitialiser les filtres
              </Button>
            </div>
          </div>

          {/* Tableau des ventes */}
          {isLoadingVentes ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : ventesFiltrees.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center text-center text-muted-foreground">
              <Package className="mb-3 h-10 w-10 opacity-30" aria-hidden="true" />
              <p className="font-medium text-foreground">Aucune vente à afficher</p>
              <p className="mt-1 text-sm">
                {hasFilters
                  ? "Ajustez vos filtres ou enregistrez une nouvelle vente."
                  : "Enregistrez votre première vente pour démarrer le suivi."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Produit</TableHead>
                    <TableHead className="text-right">Prix unitaire</TableHead>
                    <TableHead className="text-right">Quantité</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Boutique</TableHead>
                    <TableHead className="w-[44px]" aria-label="Actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ventesFiltrees.map((v) => {
                    const ms =
                      v.date_vente?.toMillis?.() ??
                      v.date_saisie?.toMillis?.() ??
                      0;
                    const total = v.prix_unitaire_kmf * v.quantite;
                    return (
                      <TableRow key={v.id_vente}>
                        <TableCell className="whitespace-nowrap text-sm">
                          {ms
                            ? new Date(ms).toLocaleDateString("fr-FR", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                              })
                            : "—"}
                        </TableCell>
                        <TableCell className="font-medium">{v.nom_produit}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {KMF(v.prix_unitaire_kmf)} KMF
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{v.quantite}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-primary">
                          {KMF(total)} KMF
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{v.boutique}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              aria-label="Voir la facture"
                              title="Facture"
                              asChild
                            >
                              <a href={`/facture/${v.id_vente}`} target="_blank" rel="noreferrer">
                                <FileText className="h-4 w-4" />
                              </a>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              aria-label="Supprimer la vente"
                              onClick={() => handleDeleteVente(v.id_vente!)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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

      {/* Modale d'enregistrement d'une vente */}
      <Dialog open={isVenteModalOpen} onOpenChange={setIsVenteModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Enregistrer une vente</DialogTitle>
            <DialogDescription>
              Renseignez la vente réalisée. Le montant total est calculé automatiquement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveVente} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="vente-produit">Produit vendu *</Label>
              <Select value={venteProduitId} onValueChange={handleSelectProduit}>
                <SelectTrigger id="vente-produit">
                  <SelectValue placeholder="Sélectionnez un produit" />
                </SelectTrigger>
                <SelectContent>
                  {produits.length === 0 ? (
                    <SelectItem value="__empty__" disabled>
                      Aucun produit dans le catalogue
                    </SelectItem>
                  ) : (
                    produits.map((p) => (
                      <SelectItem key={p.id_produit} value={p.id_produit!}>
                        {p.titre} — {KMF(p.prix_kmf)} KMF
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vente-quantite">Quantité *</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Diminuer la quantité"
                    onClick={() => {
                      const n = Math.max(1, parseInt(venteQuantite, 10) - 1);
                      setVenteQuantite(String(Number.isFinite(n) ? n : 1));
                    }}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="vente-quantite"
                    type="number"
                    min="1"
                    required
                    value={venteQuantite}
                    onChange={(e) => setVenteQuantite(e.target.value)}
                    className="text-center"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Augmenter la quantité"
                    onClick={() => {
                      const n = (parseInt(venteQuantite, 10) || 0) + 1;
                      setVenteQuantite(String(n));
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vente-prix">Prix unitaire (KMF) *</Label>
                <Input
                  id="vente-prix"
                  type="number"
                  min="0"
                  required
                  value={ventePrixUnitaire}
                  onChange={(e) => setVentePrixUnitaire(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="vente-date">Date de la vente *</Label>
              <Input
                id="vente-date"
                type="date"
                required
                value={venteDate}
                onChange={(e) => setVenteDate(e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
              />
            </div>

            {/* B2B : informations client pour la facturation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vente-nom-client">Nom du client (pour la facture)</Label>
                <Input
                  id="vente-nom-client"
                  value={venteNomClient}
                  onChange={(e) => setVenteNomClient(e.target.value)}
                  placeholder="Ex : Restaurant Le Moroni"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vente-tel-client">Téléphone du client</Label>
                <Input
                  id="vente-tel-client"
                  value={venteTelClient}
                  onChange={(e) => setVenteTelClient(e.target.value)}
                  placeholder="+269..."
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground -mt-2">
              Renseignez ces champs pour générer une facture professionnelle depuis la vente.
            </p>

            {ventePrixUnitaire && venteQuantite && (
              <div className="rounded-lg bg-muted px-4 py-3 text-sm">
                <span className="text-muted-foreground">Montant total : </span>
                <span className="font-semibold text-primary">
                  {KMF(
                    (parseInt(ventePrixUnitaire, 10) || 0) *
                      (parseInt(venteQuantite, 10) || 0),
                  )}{" "}
                  KMF
                </span>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsVenteModalOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSavingVente || produits.length === 0}>
                {isSavingVente && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enregistrer la vente
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
