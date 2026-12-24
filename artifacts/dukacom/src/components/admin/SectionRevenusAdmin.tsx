// Section « Revenus & dépenses » de l'espace administratif DukaCom.
//
// ADDITION PURE : ce composant n'altère aucun calcul ni élément existant
// de l'admin (la carte « Revenu total » historique reste inchangée). Il
// ajoute à côté :
//   1. Une courbe (SVG fait maison, aucune dépendance ajoutée) de
//      l'évolution du revenu brut (transactions MVola validées) et du
//      revenu net (après déductions).
//   2. Un bouton « Déduire une dépense » pour soustraire du revenu net
//      l'argent dépensé par l'administrateur (frais avancés, tests MVola,
//      charges…), avec possibilité d'ajouter aussi une correction.
//   3. L'historique des ajustements, chacun supprimable (réversible).
//
// Convention de montant : identique à la carte « Revenu total » existante —
// chaque transaction validée vaut le prix d'abonnement courant
// (les transactions ne stockent pas leur montant).
//
// Les ajustements sont stockés dans config/global (voir revenus-ajustements.ts).

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  Trash2,
  Wallet,
} from "lucide-react";
import type { TransactionDoc } from "@/lib/firestore-helpers";
import {
  ajouterAjustementRevenu,
  listerAjustementsRevenus,
  supprimerAjustementRevenu,
  type AjustementRevenu,
  type SensAjustement,
} from "@/lib/revenus-ajustements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const KMF = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);
const KMF_COMPACT = (n: number) =>
  new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 }).format(n);

interface PointCourbe {
  t: number;
  brut: number;
  net: number;
  libelle: string;
}

interface SectionRevenusAdminProps {
  transactions: TransactionDoc[];
  prixAbonnement: number;
}

export default function SectionRevenusAdmin({ transactions, prixAbonnement }: SectionRevenusAdminProps) {
  const { toast } = useToast();

  // ─── État (tous les hooks sont en tête : jamais après un return) ──────────
  const [ajustements, setAjustements] = useState<AjustementRevenu[]>([]);
  const [chargementAjustements, setChargementAjustements] = useState(true);
  const [dialogOuvert, setDialogOuvert] = useState(false);
  const [sens, setSens] = useState<SensAjustement>("diminution");
  const [montantInput, setMontantInput] = useState("");
  const [motifInput, setMotifInput] = useState("");
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [aSupprimer, setASupprimer] = useState<AjustementRevenu | null>(null);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);

  // ─── Chargement des ajustements (config/global) ───────────────────────────
  useEffect(() => {
    let vivant = true;
    listerAjustementsRevenus()
      .then((liste) => {
        if (vivant) setAjustements(liste);
      })
      .catch((err) => {
        console.error("Chargement des ajustements impossible :", err);
      })
      .finally(() => {
        if (vivant) setChargementAjustements(false);
      });
    return () => {
      vivant = false;
    };
  }, []);

  // ─── Totaux ────────────────────────────────────────────────────────────────
  const prix = Math.max(0, Math.round(Number(prixAbonnement) || 0));
  const txValidees = useMemo(
    () => transactions.filter((t) => t.statut_validation === "valide"),
    [transactions],
  );
  const revenuBrut = txValidees.length * prix;
  const totalDiminutions = ajustements
    .filter((a) => a.sens === "diminution")
    .reduce((s, a) => s + a.montant_kmf, 0);
  const totalAugmentations = ajustements
    .filter((a) => a.sens === "augmentation")
    .reduce((s, a) => s + a.montant_kmf, 0);
  const revenuNet = revenuBrut - totalDiminutions + totalAugmentations;

  // ─── Données de la courbe ─────────────────────────────────────────────────
  const courbe = useMemo<PointCourbe[]>(() => {
    type Evenement = { t: number; dBrut: number; dNet: number; libelle: string };
    const evenements: Evenement[] = [];

    for (const tx of txValidees) {
      const t = tx.date_soumission?.toMillis?.() ?? Date.now();
      evenements.push({
        t,
        dBrut: prix,
        dNet: prix,
        libelle: "Paiement MVola validé",
      });
    }
    for (const a of ajustements) {
      evenements.push({
        t: a.date.toMillis(),
        dBrut: 0,
        dNet: a.sens === "diminution" ? -a.montant_kmf : a.montant_kmf,
        libelle: a.sens === "diminution" ? "Dépense déduite" : "Montant ajouté",
      });
    }
    if (evenements.length === 0) return [];

    evenements.sort((x, y) => x.t - y.t);

    const t0 = evenements[0].t;
    const points: PointCourbe[] = [{ t: t0, brut: 0, net: 0, libelle: "Début" }];
    let brut = 0;
    let net = 0;
    for (const ev of evenements) {
      brut += ev.dBrut;
      net += ev.dNet;
      points.push({ t: ev.t, brut, net, libelle: ev.libelle });
    }
    points.push({
      t: Math.max(Date.now(), t0 + 1),
      brut,
      net,
      libelle: "Aujourd'hui",
    });
    return points;
  }, [txValidees, ajustements, prix]);

  // ─── Actions ───────────────────────────────────────────────────────────────
  const handleEnregistrer = async () => {
    const montant = parseInt(montantInput, 10);
    if (!Number.isFinite(montant) || montant <= 0) {
      toast({
        title: "Montant invalide",
        description: "Indiquez un montant en KMF supérieur à 0.",
        variant: "destructive",
      });
      return;
    }
    setEnvoiEnCours(true);
    try {
      await ajouterAjustementRevenu({ montant_kmf: montant, sens, motif: motifInput });
      const liste = await listerAjustementsRevenus();
      setAjustements(liste);
      setDialogOuvert(false);
      setMontantInput("");
      setMotifInput("");
      toast({
        title: sens === "diminution" ? "Dépense déduite" : "Montant ajouté",
        description: `${KMF(montant)} KMF ${sens === "diminution" ? "déduits du revenu net." : "ajoutés au revenu net."}`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Erreur",
        description: err instanceof Error ? err.message : "Impossible d'enregistrer l'ajustement.",
        variant: "destructive",
      });
    } finally {
      setEnvoiEnCours(false);
    }
  };

  const handleSupprimer = async () => {
    if (!aSupprimer) return;
    setSuppressionEnCours(true);
    try {
      await supprimerAjustementRevenu(aSupprimer.id);
      const liste = await listerAjustementsRevenus();
      setAjustements(liste);
      toast({
        title: "Ajustement annulé",
        description: `${KMF(aSupprimer.montant_kmf)} KMF ont été retirés de l'historique.`,
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Erreur",
        description: "Impossible de supprimer cet ajustement.",
        variant: "destructive",
      });
    } finally {
      setASupprimer(null);
      setSuppressionEnCours(false);
    }
  };

  // ─── Rendu de la courbe SVG ────────────────────────────────────────────────
  const W = 800;
  const H = 320;
  const padL = 66;
  const padR = 20;
  const padT = 24;
  const padB = 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  let cheminBrut = "";
  let cheminNet = "";
  let cheminAire = "";
  let yMax = 5000;
  if (courbe.length >= 2) {
    const t0 = courbe[0].t;
    const tN = courbe[courbe.length - 1].t;
    const maxVal = Math.max(...courbe.map((p) => Math.max(p.brut, p.net)));
    yMax = Math.max(5000, Math.ceil((maxVal * 1.05) / 5000) * 5000);
    const x = (t: number) => padL + ((t - t0) / Math.max(1, tN - t0)) * plotW;
    const y = (v: number) => padT + (1 - v / yMax) * plotH;

    cheminBrut = courbe.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.brut).toFixed(1)}`).join(" ");
    cheminNet = courbe.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.net).toFixed(1)}`).join(" ");
    const dernier = courbe[courbe.length - 1];
    cheminAire = `${cheminBrut} L${x(dernier.t).toFixed(1)},${y(0).toFixed(1)} L${x(courbe[0].t).toFixed(1)},${y(0).toFixed(1)} Z`;

    const lignesY = [0, 0.25, 0.5, 0.75, 1];
    const grille = lignesY.map((f) => ({
      v: yMax * f,
      yy: y(yMax * f),
    }));

    const formatDate = (t: number) =>
      new Date(t).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });

    return (
      <div className="mb-8">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-lg">Revenus &amp; dépenses</CardTitle>
                  <CardDescription>
                    Évolution du revenu et déduction de l'argent que vous avez dépensé. La carte
                    « Revenu total » ci-dessus reste le calcul historique d'origine.
                  </CardDescription>
                </div>
              </div>
              <Button onClick={() => { setSens("diminution"); setDialogOuvert(true); }} className="gap-2 shrink-0">
                <ArrowDownRight className="w-4 h-4" />
                Déduire une dépense
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Totaux */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Revenu brut</p>
                <p className="text-xl font-bold mt-1">{KMF(revenuBrut)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
                <p className="text-xs text-muted-foreground mt-1">{txValidees.length} paiement(s) validé(s) × {KMF(prix)} KMF</p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Déductions nettes</p>
                <p className={`text-xl font-bold mt-1 ${(totalDiminutions - totalAugmentations) > 0 ? "text-red-600" : (totalAugmentations - totalDiminutions) > 0 ? "text-green-600" : ""}`}>
                  {(totalDiminutions - totalAugmentations) > 0 ? "−" : (totalAugmentations - totalDiminutions) > 0 ? "+" : ""}
                  {KMF(Math.abs(totalDiminutions - totalAugmentations))} <span className="text-sm font-normal text-muted-foreground">KMF</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">{ajustements.length} ajustement(s) enregistré(s)</p>
              </div>
              <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-4">
                <p className="text-xs text-primary/80 uppercase tracking-wide font-semibold">Revenu net</p>
                <p className="text-xl font-bold mt-1 text-primary">{KMF(revenuNet)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
                <p className="text-xs text-muted-foreground mt-1">Revenu brut après ajustements</p>
              </div>
            </div>

            {/* Courbe */}
            <div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mb-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-6 h-0.5 rounded" style={{ backgroundColor: "#1B3A6B" }} />
                  Revenu brut (transactions validées)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-6 border-t-2 border-dashed" style={{ borderColor: "#1a9d52" }} />
                  Revenu net (après ajustements)
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border bg-white">
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minWidth: 640 }} role="img" aria-label="Courbe d'évolution du revenu brut et du revenu net">
                  {/* Grille horizontale + labels Y */}
                  {grille.map((g, i) => (
                    <g key={`g${i}`}>
                      <line x1={padL} x2={W - padR} y1={g.yy} y2={g.yy} stroke="#e5e9f0" strokeWidth="1" />
                      <text x={padL - 8} y={g.yy + 4} textAnchor="end" fontSize="11" fill="#98a2b3">
                        {KMF_COMPACT(Math.round(g.v))}
                      </text>
                    </g>
                  ))}
                  {/* Labels X */}
                  <text x={x(courbe[0].t)} y={H - 12} textAnchor="start" fontSize="11" fill="#98a2b3">{formatDate(courbe[0].t)}</text>
                  <text x={x((courbe[0].t + courbe[courbe.length - 1].t) / 2)} y={H - 12} textAnchor="middle" fontSize="11" fill="#98a2b3">
                    {formatDate((courbe[0].t + courbe[courbe.length - 1].t) / 2)}
                  </text>
                  <text x={x(courbe[courbe.length - 1].t)} y={H - 12} textAnchor="end" fontSize="11" fill="#98a2b3">
                    {formatDate(courbe[courbe.length - 1].t)}
                  </text>
                  {/* Aire sous le brut */}
                  <path d={cheminAire} fill="#1B3A6B" opacity="0.08" />
                  {/* Lignes */}
                  <path d={cheminBrut} fill="none" stroke="#1B3A6B" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                  <path d={cheminNet} fill="none" stroke="#1a9d52" strokeWidth="2" strokeDasharray="6 4" strokeLinejoin="round" strokeLinecap="round" />
                  {/* Points + infobulles natives */}
                  {courbe.map((p, i) => {
                    const xx = x(p.t);
                    return (
                      <g key={`p${i}`}>
                        <circle cx={xx} cy={y(p.brut)} r="4" fill="#1B3A6B">
                          <title>{`${new Date(p.t).toLocaleDateString("fr-FR")} — ${p.libelle} · Brut : ${KMF(p.brut)} KMF · Net : ${KMF(p.net)} KMF`}</title>
                        </circle>
                        <circle cx={xx} cy={y(p.net)} r="3" fill="#1a9d52">
                          <title>{`${new Date(p.t).toLocaleDateString("fr-FR")} — ${p.libelle} · Brut : ${KMF(p.brut)} KMF · Net : ${KMF(p.net)} KMF`}</title>
                        </circle>
                      </g>
                    );
                  })}
                  {/* Valeur finale */}
                  <text x={x(courbe[courbe.length - 1].t) - 10} y={y(courbe[courbe.length - 1].brut) - 10} textAnchor="end" fontSize="12" fontWeight="600" fill="#1B3A6B">
                    {KMF_COMPACT(courbe[courbe.length - 1].brut)}
                  </text>
                </svg>
              </div>
            </div>

            {/* Historique des ajustements */}
            <div>
              <p className="text-sm font-semibold mb-2">Historique des ajustements</p>
              {chargementAjustements ? (
                <div className="flex items-center justify-center py-6 text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Chargement…
                </div>
              ) : ajustements.length === 0 ? (
                <p className="text-sm text-muted-foreground border rounded-lg p-4 bg-muted/30">
                  Aucun ajustement pour l'instant. Utilisez « Déduire une dépense » pour soustraire
                  du revenu net l'argent que vous avez dépensé (ex. frais avancés, paiement test).
                  Chaque ajustement reste annulable.
                </p>
              ) : (
                <ul className="divide-y rounded-lg border overflow-hidden">
                  {[...ajustements].reverse().map((a) => (
                    <li key={a.id} className="flex items-center gap-3 p-3 bg-white">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${a.sens === "diminution" ? "bg-red-50" : "bg-green-50"}`}
                      >
                        {a.sens === "diminution" ? (
                          <ArrowDownRight className="w-4 h-4 text-red-600" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 text-green-600" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {a.sens === "diminution" ? "−" : "+"} {KMF(a.montant_kmf)} KMF
                          {a.motif ? <span className="font-normal text-muted-foreground"> — {a.motif}</span> : null}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.date?.toDate?.().toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) ?? "—"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => setASupprimer(a)}
                        aria-label="Annuler cet ajustement"
                        title="Annuler cet ajustement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Dialog d'ajustement */}
        <Dialog open={dialogOuvert} onOpenChange={setDialogOuvert}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Ajuster les revenus</DialogTitle>
              <DialogDescription>
                Le montant sera enregistré séparément — les transactions et la carte « Revenu total »
                restent inchangées. Vous pourrez annuler depuis l'historique.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-1">
              <div className="space-y-2">
                <Label>Type d'ajustement</Label>
                <Select value={sens} onValueChange={(v) => setSens(v as SensAjustement)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diminution">Déduire une dépense (diminue le revenu net)</SelectItem>
                    <SelectItem value="augmentation">Ajouter un montant (augmente le revenu net)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aj-montant">Montant (KMF)</Label>
                <Input
                  id="aj-montant"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="ex. 15000"
                  value={montantInput}
                  onChange={(e) => setMontantInput(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="aj-motif">Motif (facultatif)</Label>
                <Input
                  id="aj-motif"
                  type="text"
                  maxLength={140}
                  placeholder="ex. frais de livraison avancés, paiement test…"
                  value={motifInput}
                  onChange={(e) => setMotifInput(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOuvert(false)} disabled={envoiEnCours}>
                Annuler
              </Button>
              <Button onClick={handleEnregistrer} disabled={envoiEnCours}>
                {envoiEnCours && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirmation de suppression */}
        <AlertDialog open={aSupprimer !== null} onOpenChange={(o) => { if (!o) setASupprimer(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Annuler cet ajustement ?</AlertDialogTitle>
              <AlertDialogDescription>
                {aSupprimer
                  ? `${aSupprimer.sens === "diminution" ? "La déduction de" : "L'ajout de"} ${KMF(aSupprimer.montant_kmf)} KMF sera retiré de l'historique et le revenu net recalculé.`
                  : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={suppressionEnCours}>Garder</AlertDialogCancel>
              <AlertDialogAction onClick={handleSupprimer} disabled={suppressionEnCours}>
                {suppressionEnCours && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Annuler l'ajustement
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ─── État vide : aucune donnée à tracer ───────────────────────────────────
  return (
    <div className="mb-8">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Revenus &amp; dépenses</CardTitle>
                <CardDescription>
                  La courbe apparaîtra dès le premier paiement validé ou premier ajustement.
                </CardDescription>
              </div>
            </div>
            <Button onClick={() => { setSens("diminution"); setDialogOuvert(true); }} className="gap-2 shrink-0">
              <ArrowDownRight className="w-4 h-4" />
              Déduire une dépense
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Revenu brut</p>
              <p className="text-xl font-bold mt-1">{KMF(revenuBrut)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Déductions nettes</p>
              <p className="text-xl font-bold mt-1">{KMF(totalDiminutions - totalAugmentations)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
            </div>
            <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-4">
              <p className="text-xs text-primary/80 uppercase tracking-wide font-semibold">Revenu net</p>
              <p className="text-xl font-bold mt-1 text-primary">{KMF(revenuNet)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground border rounded-lg p-4 bg-muted/30">
            Aucune donnée à tracer pour l'instant : aucune transaction MVola validée et aucun
            ajustement. La courbe s'affichera automatiquement dès qu'il y aura au moins un paiement
            validé ou un montant déduit.
          </p>
        </CardContent>

        {/* Dialog + confirmation partagés avec l'état principal */}
        <Dialog open={dialogOuvert} onOpenChange={setDialogOuvert}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Ajuster les revenus</DialogTitle>
              <DialogDescription>
                Le montant sera enregistré séparément — les transactions restent inchangées.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-1">
              <div className="space-y-2">
                <Label>Type d'ajustement</Label>
                <Select value={sens} onValueChange={(v) => setSens(v as SensAjustement)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="diminution">Déduire une dépense (diminue le revenu net)</SelectItem>
                    <SelectItem value="augmentation">Ajouter un montant (augmente le revenu net)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aj-montant-vide">Montant (KMF)</Label>
                <Input
                  id="aj-montant-vide"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  placeholder="ex. 15000"
                  value={montantInput}
                  onChange={(e) => setMontantInput(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="aj-motif-vide">Motif (facultatif)</Label>
                <Input
                  id="aj-motif-vide"
                  type="text"
                  maxLength={140}
                  placeholder="ex. frais avancés, paiement test…"
                  value={motifInput}
                  onChange={(e) => setMotifInput(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOuvert(false)} disabled={envoiEnCours}>
                Annuler
              </Button>
              <Button onClick={handleEnregistrer} disabled={envoiEnCours}>
                {envoiEnCours && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog open={aSupprimer !== null} onOpenChange={(o) => { if (!o) setASupprimer(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Annuler cet ajustement ?</AlertDialogTitle>
              <AlertDialogDescription>
                {aSupprimer
                  ? `${aSupprimer.sens === "diminution" ? "La déduction de" : "L'ajout de"} ${KMF(aSupprimer.montant_kmf)} KMF sera retirée et le revenu net recalculé.`
                  : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={suppressionEnCours}>Garder</AlertDialogCancel>
              <AlertDialogAction onClick={handleSupprimer} disabled={suppressionEnCours}>
                {suppressionEnCours && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Annuler l'ajustement
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
    </div>
  );
}
