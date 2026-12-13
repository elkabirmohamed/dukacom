import { useState, useEffect, useMemo, Component, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import {
  getAllUsers,
  getAllEntreprises,
  getPendingTransactions,
  getAllTransactions,
  getConfig,
  updateConfig,
  updateEntreprise,
  validateTransaction,
  refuseTransaction,
  UserDoc,
  EntrepriseDoc,
  TransactionDoc,
  ConfigDoc,
  Timestamp,
  daysUntilExpiration
} from "@/lib/firestore-helpers";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users, Store, Activity, ExternalLink, CheckCircle, XCircle, BadgeCheck, Coins, TrendingUp, Clock, Search, Download } from "lucide-react";
import { sendRecuPaiementEmail } from "@/lib/email";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const KMF = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);

// Error Boundary : empêche un crash des graphiques de planter toute la page admin.
class ChartErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <p>Les graphiques sont temporairement indisponibles.</p>
            <p className="text-xs mt-1">Les statistiques ci-dessus restent correctes.</p>
          </CardContent>
        </Card>
      );
    }
    return this.props.children;
  }
}

export default function Admin() {
  const { userDoc, loading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserDoc[]>([]);
  const [entreprises, setEntreprises] = useState<EntrepriseDoc[]>([]);
  const [transactions, setTransactions] = useState<TransactionDoc[]>([]);
  const [allTransactions, setAllTransactions] = useState<TransactionDoc[]>([]);
  const [config, setConfig] = useState<ConfigDoc | null>(null);
  const [searchEnt, setSearchEnt] = useState("");
  
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  // Config form state
  const [mvolaNumber, setMvolaNumber] = useState("");
  const [abonnementPrix, setAbonnementPrix] = useState("");
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!userDoc || (userDoc.role !== "admin" && !userDoc.isAdmin)) {
        setLocation("/");
        return;
      }
      
      try {
        const [u, e, pending, all, c] = await Promise.all([
          getAllUsers(),
          getAllEntreprises(),
          getPendingTransactions(),
          getAllTransactions(),
          getConfig()
        ]);
        
        setUsers(u);
        setEntreprises(e);
        setTransactions(pending);
        setAllTransactions(all);
        setConfig(c);
        
        setMvolaNumber(c.mvola_number);
        setAbonnementPrix(c.abonnement_mensuel_kmf.toString());
      } catch (err) {
        console.error(err);
        toast({ title: "Erreur", description: "Impossible de charger les données administrateur.", variant: "destructive" });
      } finally {
        setIsLoadingData(false);
      }
    }
    
    if (!loading) loadData();
  }, [userDoc, loading, setLocation, toast]);

  const handleToggleVerifie = async (entId: string, currentlyVerified: boolean) => {
    try {
      await updateEntreprise(entId, { verifie: !currentlyVerified });
      setEntreprises(prev => prev.map(e =>
        e.id_entreprise === entId ? { ...e, verifie: !currentlyVerified } : e
      ));
      toast({
        title: currentlyVerified ? "Badge retiré" : "Boutique vérifiée",
        description: currentlyVerified
          ? "Le badge « Vérifiée » n'est plus affiché publiquement."
          : "Le badge vert « Vérifiée » est maintenant visible sur la boutique.",
      });
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Impossible de modifier le badge.", variant: "destructive" });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      await updateConfig({
        mvola_number: mvolaNumber,
        abonnement_mensuel_kmf: parseInt(abonnementPrix, 10)
      });
      toast({ title: "Succès", description: "Configuration mise à jour." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Échec de la mise à jour.", variant: "destructive" });
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleValidateTx = async (txId: string, entId: string) => {
    if (!confirm("Valider cette transaction et activer l'entreprise pour 30 jours ?")) return;
    try {
      await validateTransaction(txId, entId);

      const now = new Date();
      const expiration = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      setTransactions(prev => prev.filter(t => t.id_transaction !== txId));
      
      // Update local entreprises state
      setEntreprises(prev => prev.map(e => {
        if (e.id_entreprise === entId) {
          return {
            ...e,
            statut_abonnement: "actif",
            date_expiration_abonnement: Timestamp.fromMillis(expiration.getTime())
          };
        }
        return e;
      }));
      
      toast({ title: "Validé", description: "Abonnement activé avec succès." });

      // Envoi du reçu officiel par e-mail au commerçant (non bloquant)
      const ent = entreprises.find(e => e.id_entreprise === entId);
      if (ent?.email_contact) {
        sendRecuPaiementEmail({
          toEmail: ent.email_contact,
          nomEntreprise: ent.nom_entreprise,
          montantKmf: config?.abonnement_mensuel_kmf ?? 5000,
          dateValidation: now,
          dateExpiration: expiration,
        }).then(result => {
          if (result.envoye) {
            toast({ title: "Reçu envoyé", description: `Un e-mail de confirmation a été envoyé à ${ent.email_contact}.` });
          } else if (result.raison === "email_manquant") {
            toast({ title: "Reçu non envoyé", description: "Aucune adresse e-mail renseignée pour cette entreprise.", variant: "destructive" });
          } else {
            // erreur_envoi ou reseau — le détail vient de la fonction serverless
            toast({
              title: "Reçu non envoyé",
              description: result.detail
                ? `${result.detail} — l'abonnement reste actif.`
                : `L'e-mail n'a pas pu être envoyé à ${ent.email_contact}. Vérifiez RESEND_API_KEY sur Vercel.`,
              variant: "destructive",
            });
          }
        });
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Échec de la validation.", variant: "destructive" });
    }
  };

  const handleRefuseTx = async (txId: string) => {
    if (!confirm("Refuser définitivement cette transaction ?")) return;
    try {
      await refuseTransaction(txId);
      setTransactions(transactions.filter(t => t.id_transaction !== txId));
      toast({ title: "Refusé", description: "Transaction refusée." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Échec de l'opération.", variant: "destructive" });
    }
  };

  if (loading || isLoadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const activeEnt = entreprises.filter(e => e.statut_abonnement === "actif").length;
  const suspendedEnt = entreprises.length - activeEnt;

  // ─── Statistiques de paiements ─────────────────────────────────────
  const prixAbonnement = config?.abonnement_mensuel_kmf ?? 5000;
  const txValidees = allTransactions.filter(t => t.statut_validation === "valide");
  const txRefusees = allTransactions.filter(t => t.statut_validation === "refuse");
  const txEnAttente = allTransactions.filter(t => t.statut_validation === "en_attente");
  const revenuTotal = txValidees.length * prixAbonnement;
  const tauxConversion = allTransactions.length > 0
    ? Math.round((txValidees.length / allTransactions.length) * 100)
    : 0;

  // ─── Courbe : revenu par mois (12 derniers mois) ───────────────────
  const revenuParMois = useMemo(() => {
    const map = new Map<string, { ms: number; revenu: number; count: number }>();
    const now = Date.now();
    // Initialise les 12 derniers mois.
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now);
      d.setMonth(d.getMonth() - i);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      map.set(key, { ms: d.getTime(), revenu: 0, count: 0 });
    }
    txValidees.forEach((t) => {
      const ms = t.date_soumission?.toMillis?.() ?? 0;
      if (ms === 0) return;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const existing = map.get(key);
      if (existing) {
        existing.revenu += prixAbonnement;
        existing.count += 1;
      }
    });
    return Array.from(map.values()).map((b) => ({
      label: new Date(b.ms).toLocaleDateString("fr-FR", { month: "short" }),
      revenu: b.revenu,
      count: b.count,
    }));
  }, [txValidees, prixAbonnement]);

  // ─── Bar chart : répartition des paiements ─────────────────────────
  const repartitionPaiements = [
    { label: "Validés", valeur: txValidees.length, couleur: "hsl(142 71% 45%)" },
    { label: "En attente", valeur: txEnAttente.length, couleur: "hsl(45 93% 47%)" },
    { label: "Refusés", valeur: txRefusees.length, couleur: "hsl(0 84% 60%)" },
  ];

  // ─── Entreprises filtrées par recherche ────────────────────────────
  const entreprisesFiltrees = useMemo(() => {
    const q = searchEnt.trim().toLocaleLowerCase("fr");
    if (!q) return entreprises;
    return entreprises.filter((e) =>
      [e.nom_entreprise, e.ville, e.email_contact || "", e.whatsapp_num, e.categorie || ""]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(q),
    );
  }, [entreprises, searchEnt]);

  const chartConfig = {
    revenu: { label: "Revenu (KMF)", color: "hsl(var(--chart-1))" },
    count: { label: "Abonnements", color: "hsl(var(--chart-2))" },
  } satisfies ChartConfig;

  const barChartConfig = {
    valeur: { label: "Transactions", color: "hsl(var(--chart-1))" },
  } satisfies ChartConfig;

  // Export CSV des entreprises
  const handleExportEntreprises = () => {
    const header = ["Nom", "Ville", "WhatsApp", "Email", "Categorie", "Statut", "Verifiee", "Expiration"];
    const rows = entreprises.map((e) => {
      const exp = e.date_expiration_abonnement?.toDate?.();
      return [
        e.nom_entreprise,
        e.ville,
        e.whatsapp_num,
        e.email_contact || "",
        e.categorie || "",
        e.statut_abonnement,
        e.verifie ? "Oui" : "Non",
        exp ? exp.toLocaleDateString("fr-FR") : "",
      ].map((c) => {
        const s = String(c).replace(/"/g, '""');
        return /[;"\n]/.test(s) ? `"${s}"` : s;
      }).join(";");
    });
    const csv = "\uFEFF" + [header.join(";"), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `entreprises-dukacom-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 bg-destructive/10 rounded-lg flex items-center justify-center">
          <Activity className="w-6 h-6 text-destructive" />
        </div>
        <div>
          <h1 className="text-3xl font-bold">Administration</h1>
          <p className="text-muted-foreground">Espace de gestion DukaCom</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Utilisateurs</p>
              <p className="text-2xl font-bold">{users.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Boutiques</p>
              <p className="text-2xl font-bold">{entreprises.length}</p>
              <p className="text-xs text-muted-foreground">{activeEnt} actives · {suspendedEnt} suspendues</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Revenu total</p>
              <p className="text-2xl font-bold">{KMF(revenuTotal)} <span className="text-sm font-normal text-muted-foreground">KMF</span></p>
              <p className="text-xs text-muted-foreground">{txValidees.length} abonnements validés</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5 text-purple-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Taux conversion</p>
              <p className="text-2xl font-bold">{tauxConversion}%</p>
              <p className="text-xs text-muted-foreground">{allTransactions.length} paiements reçus</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats rapides paiements */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <Card className="border-green-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><CheckCircle className="w-3 h-3 text-green-500" /> Validés</p>
              <p className="text-3xl font-bold text-green-600">{txValidees.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><Clock className="w-3 h-3 text-amber-500" /> En attente</p>
              <p className="text-3xl font-bold text-amber-600">{txEnAttente.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><XCircle className="w-3 h-3 text-red-500" /> Refusés</p>
              <p className="text-3xl font-bold text-red-600">{txRefusees.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="w-full bg-white rounded-xl shadow-sm border p-1">
        <TabsList className="w-full flex justify-start p-1 bg-muted/50 overflow-x-auto h-auto">
          <TabsTrigger value="overview" className="py-2 px-4 data-[state=active]:bg-background">
            Vue d'ensemble
          </TabsTrigger>
          <TabsTrigger value="transactions" className="py-2 px-4 data-[state=active]:bg-background">
            Transactions ({transactions.length})
          </TabsTrigger>
          <TabsTrigger value="entreprises" className="py-2 px-4 data-[state=active]:bg-background">
            Entreprises
          </TabsTrigger>
          <TabsTrigger value="config" className="py-2 px-4 data-[state=active]:bg-background">
            Configuration
          </TabsTrigger>
          <TabsTrigger value="messagerie" className="py-2 px-4 data-[state=active]:bg-background">
            Messagerie
          </TabsTrigger>
        </TabsList>
        
        <div className="p-6">
          {/* ─── Vue d'ensemble : courbes ─── */}
          <TabsContent value="overview" className="m-0 space-y-6 animate-in fade-in">
            <ChartErrorBoundary>
            {/* Courbe revenu par mois */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><TrendingUp className="w-5 h-5 text-primary" /> Revenu des abonnements (12 derniers mois)</CardTitle>
                <CardDescription>Revenu mensuel en KMF généré par les abonnements validés.</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                  <AreaChart data={revenuParMois} margin={{ top: 10, right: 20, bottom: 0, left: 8 }}>
                    <defs>
                      <linearGradient id="fillRevenu" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={20} />
                    <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => `${KMF(Number(v))} KMF`} />} />
                    <Area type="monotone" dataKey="revenu" stroke="hsl(var(--chart-1))" strokeWidth={2} fill="url(#fillRevenu)" dot={{ r: 3 }} />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* Bar chart : répartition paiements + croissance boutiques */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Répartition des paiements</CardTitle>
                  <CardDescription>{allTransactions.length} transactions au total · taux de conversion {tauxConversion}%</CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer config={barChartConfig} className="aspect-auto h-48 w-full">
                    <BarChart data={repartitionPaiements} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                      <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
                      <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                      <Bar dataKey="valeur" radius={[6, 6, 0, 0]}>
                        {repartitionPaiements.map((entry, i) => (
                          <Cell key={i} fill={entry.couleur} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Croissance des boutiques</CardTitle>
                  <CardDescription>{entreprises.length} boutiques inscrites · {activeEnt} actives</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg bg-muted p-3">
                    <span className="text-sm text-muted-foreground">Total boutiques</span>
                    <span className="text-xl font-bold">{entreprises.length}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-green-50 p-3">
                    <span className="text-sm text-green-700">Actives</span>
                    <span className="text-xl font-bold text-green-600">{activeEnt}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-red-50 p-3">
                    <span className="text-sm text-red-700">Suspendues</span>
                    <span className="text-xl font-bold text-red-600">{suspendedEnt}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-blue-50 p-3">
                    <span className="text-sm text-blue-700">Vérifiées</span>
                    <span className="text-xl font-bold text-blue-600">{entreprises.filter(e => e.verifie).length}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
            </ChartErrorBoundary>
          </TabsContent>

          <TabsContent value="transactions" className="m-0 space-y-4 animate-in fade-in">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">Validation des paiements MVola</h3>
            </div>
            
            {transactions.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground border rounded-lg bg-gray-50/50">
                <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-500/50" />
                <p>Aucune transaction en attente.</p>
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Réf MVola</TableHead>
                      <TableHead>Reçu</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map(tx => {
                      const ent = entreprises.find(e => e.id_entreprise === tx.id_entreprise_fk);
                      const date = tx.date_soumission?.toDate().toLocaleDateString('fr-FR');
                      
                      return (
                        <TableRow key={tx.id_transaction}>
                          <TableCell className="font-medium whitespace-nowrap">{date}</TableCell>
                          <TableCell>{ent?.nom_entreprise || 'Inconnue'}</TableCell>
                          <TableCell className="font-mono">{tx.reference_mvola}</TableCell>
                          <TableCell>
                            <a href={tx.recu_file_url} target="_blank" rel="noreferrer" className="flex items-center text-primary hover:underline text-sm font-medium">
                              Voir le reçu <ExternalLink className="w-3 h-3 ml-1" />
                            </a>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handleValidateTx(tx.id_transaction!, tx.id_entreprise_fk)}>
                                <CheckCircle className="w-4 h-4 mr-1" /> Valider
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleRefuseTx(tx.id_transaction!)}>
                                <XCircle className="w-4 h-4 mr-1" /> Refuser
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
          </TabsContent>

          <TabsContent value="entreprises" className="m-0 space-y-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row justify-between gap-3 mb-4">
              <h3 className="text-lg font-semibold">Liste des entreprises ({entreprisesFiltrees.length})</h3>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchEnt}
                    onChange={(e) => setSearchEnt(e.target.value)}
                    placeholder="Rechercher…"
                    className="pl-9 w-48"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={handleExportEntreprises}>
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Nom</TableHead>
                    <TableHead>Ville</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Vérifiée</TableHead>
                    <TableHead>Expiration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entreprisesFiltrees.map(e => {
                    const isExp = e.statut_abonnement === "suspendu";
                    const expDate = e.date_expiration_abonnement?.toDate();
                    const daysLeft = daysUntilExpiration(e.date_expiration_abonnement);
                    
                    return (
                      <TableRow key={e.id_entreprise}>
                        <TableCell className="font-medium">{e.nom_entreprise}</TableCell>
                        <TableCell>{e.ville}</TableCell>
                        <TableCell className="text-sm">{e.email_contact || e.whatsapp_num}</TableCell>
                        <TableCell>
                          <Badge variant={isExp ? "destructive" : "default"} className={!isExp ? "bg-green-500" : ""}>
                            {e.statut_abonnement}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant={e.verifie ? "default" : "outline"}
                            size="sm"
                            className={e.verifie ? "bg-green-600 hover:bg-green-700 text-white" : ""}
                            onClick={() => handleToggleVerifie(e.id_entreprise!, !!e.verifie)}
                            title={e.verifie ? "Retirer le badge Vérifiée" : "Attribuer le badge Vérifiée"}
                          >
                            <BadgeCheck className="w-4 h-4 mr-1" />
                            {e.verifie ? "Oui" : "Non"}
                          </Button>
                        </TableCell>
                        <TableCell className={daysLeft < 5 && !isExp ? "text-orange-600 font-bold" : ""}>
                          {expDate?.toLocaleDateString('fr-FR')} 
                          {!isExp && <span className="text-xs ml-2 opacity-70">({daysLeft}j)</span>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="config" className="m-0 animate-in fade-in">
            <Card className="max-w-xl">
              <CardHeader>
                <CardTitle>Paramètres Globaux</CardTitle>
                <CardDescription>Configuration du service de paiement et facturation</CardDescription>
              </CardHeader>
              <form onSubmit={handleSaveConfig}>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="mvola">Numéro MVola de réception</Label>
                    <Input id="mvola" required value={mvolaNumber} onChange={e => setMvolaNumber(e.target.value)} />
                    <p className="text-xs text-muted-foreground">Sera affiché aux entreprises lors du renouvellement.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prix">Prix abonnement mensuel (KMF)</Label>
                    <Input id="prix" type="number" required value={abonnementPrix} onChange={e => setAbonnementPrix(e.target.value)} />
                  </div>
                </CardContent>
                <CardFooter>
                  <Button type="submit" disabled={isSavingConfig}>
                    {isSavingConfig && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Enregistrer les modifications
                  </Button>
                </CardFooter>
              </form>
            </Card>

            {/* Statut envoi des reçus (Resend via /api/send-receipt) */}
            <Card className="max-w-xl mt-6">
              <CardHeader>
                <CardTitle className="text-lg">Envoi des reçus par e-mail</CardTitle>
                <CardDescription>
                  Service Resend via la fonction serverless /api/send-receipt. Le reçu est envoyé automatiquement au commerçant après chaque validation de paiement MVola.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span>La fonction serverless est en place. Pour que les e-mails partent réellement, ajoutez la variable d'environnement <code className="text-foreground bg-muted px-1.5 py-0.5 rounded">RESEND_API_KEY</code> sur Vercel.</span>
                </div>
                <div className="rounded-lg bg-muted p-3 text-xs space-y-1">
                  <p className="font-medium text-foreground">Configuration (une seule fois) :</p>
                  <ol className="list-decimal pl-4 text-muted-foreground space-y-1">
                    <li>Créez un compte gratuit sur <a href="https://resend.com" target="_blank" rel="noreferrer" className="text-primary underline">resend.com</a> (100 e-mails/jour offerts).</li>
                    <li>Dashboard → API Keys → Create API Key → copiez la clé (commence par <code>re_</code>).</li>
                    <li>Vercel → dukacom → Settings → Environment Variables → ajoutez <code>RESEND_API_KEY</code> = votre clé.</li>
                    <li>(Optionnel) Ajoutez <code>RESEND_FROM</code> = <code>DukaCom &lt;reception@votre-domaine.com&gt;</code> après avoir vérifié votre domaine dans Resend. Sans ça, l'envoi de test utilise <code>onboarding@resend.dev</code>.</li>
                    <li>Redéployez (n'importe quel push, ou bouton « Redeploy »).</li>
                  </ol>
                </div>
                <p className="text-xs text-muted-foreground">
                  Le template HTML du reçu est déjà intégré dans la fonction serverless — aucun template à créer dans un dashboard externe.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="messagerie" className="m-0 animate-in fade-in">
            <h3 className="text-lg font-semibold mb-4">Emails des entreprises</h3>
            <div className="flex flex-wrap gap-2">
              {entreprises.filter(e => e.email_contact).map(e => (
                <Button key={e.id_entreprise} variant="outline" asChild size="sm">
                  <a href={`mailto:${e.email_contact}`}>
                    {e.nom_entreprise} ({e.email_contact})
                  </a>
                </Button>
              ))}
            </div>
            
            <h3 className="text-lg font-semibold mt-8 mb-4">Emails de tous les utilisateurs</h3>
            <div className="flex flex-wrap gap-2">
              {users.map(u => (
                <Button key={u.uid} variant="secondary" asChild size="sm">
                  <a href={`mailto:${u.email}`}>
                    {u.nom}
                  </a>
                </Button>
              ))}
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
