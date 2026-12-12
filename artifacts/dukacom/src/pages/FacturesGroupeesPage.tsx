import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { FileText, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EntrepriseDoc,
  VenteDoc,
  getEntreprise,
  getVente,
} from "@/lib/firestore-helpers";

const KMF = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n);

function genererNumeroFacture(ids: string[], annee: number): string {
  // Numéro dérivé du hash des IDs pour rester stable.
  const concat = ids.slice().sort().join("");
  let hash = 0;
  for (let i = 0; i < concat.length; i++) {
    hash = ((hash << 5) - hash + concat.charCodeAt(i)) | 0;
  }
  const suffix = Math.abs(hash).toString(36).toUpperCase().slice(0, 4).padEnd(4, "0");
  return `FAC-${annee}-${suffix}`;
}

export default function FacturesGroupeesPage() {
  const [params] = useRoute("/factures");
  const [ventes, setVentes] = useState<VenteDoc[]>([]);
  const [entreprise, setEntreprise] = useState<EntrepriseDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      // Les IDs arrivent en query param ?ids=a,b,c
      const search = typeof window !== "undefined" ? window.location.search : "";
      const ids = new URLSearchParams(search).get("ids")?.split(",").filter(Boolean) ?? [];
      if (ids.length === 0) {
        if (!cancelled) setNotFound(true);
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const vs = await Promise.all(ids.map((id) => getVente(id)));
        const valides = vs.filter((v): v is VenteDoc => v !== null);
        if (valides.length === 0) {
          if (!cancelled) setNotFound(true);
          return;
        }
        // Toutes les ventes doivent appartenir à la même entreprise.
        const entId = valides[0].id_entreprise_fk;
        const ent = await getEntreprise(entId);
        if (!cancelled) {
          setVentes(valides.sort((a, b) => {
            const aMs = a.date_vente?.toMillis?.() ?? 0;
            const bMs = b.date_vente?.toMillis?.() ?? 0;
            return aMs - bMs;
          }));
          setEntreprise(ent);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || ventes.length === 0) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-2xl font-bold mb-2">Facture introuvable</h1>
        <p className="text-muted-foreground">Aucune vente correspondante.</p>
      </div>
    );
  }

  const premiereDate = ventes[0].date_vente?.toDate?.() ?? new Date();
  const total = ventes.reduce((s, v) => s + v.prix_unitaire_kmf * v.quantite, 0);
  const annee = premiereDate.getFullYear();
  const numeroFacture = genererNumeroFacture(ventes.map((v) => v.id_vente!), annee);
  const client = ventes[0].nom_client || "Client";
  const telClient = ventes[0].telephone_client;

  return (
    <div className="min-h-screen bg-background">
      <div className="no-print sticky top-0 z-10 border-b bg-background/95 backdrop-blur py-3 print:hidden">
        <div className="container mx-auto px-4 flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">Facture groupée {numeroFacture} · {ventes.length} article{ventes.length === 1 ? "" : "s"}</span>
          <Button onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-2" />
            Imprimer / PDF
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="bg-white text-black rounded-lg border shadow-sm p-8 md:p-12">
          {/* En-tête */}
          <div className="flex items-start justify-between gap-6 flex-wrap border-b pb-6 mb-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                {entreprise?.logo_url && (
                  <img src={entreprise.logo_url} alt="" className="h-12 w-12 rounded-lg object-cover border" />
                )}
                <div>
                  <h1 className="text-2xl font-bold leading-tight">{entreprise?.nom_entreprise || "Boutique"}</h1>
                  {entreprise?.categorie && <p className="text-xs text-gray-500">{entreprise.categorie}</p>}
                </div>
              </div>
              <div className="text-sm text-gray-600 space-y-0.5">
                <p>{entreprise?.ville}{entreprise?.adresse ? ` · ${entreprise.adresse}` : ""}</p>
                <p>WhatsApp : {entreprise?.whatsapp_num}</p>
                {entreprise?.email_contact && <p>Email : {entreprise.email_contact}</p>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold tracking-tight">FACTURE</p>
              <p className="text-sm font-medium mt-1">N° {numeroFacture}</p>
              <p className="text-sm text-gray-600">Date : {premiereDate.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</p>
            </div>
          </div>

          {/* Client */}
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Facturé à</p>
            <p className="font-semibold">{client}</p>
            {telClient && <p className="text-sm text-gray-600">{telClient}</p>}
          </div>

          {/* Détail consolidé */}
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-black">
                <th className="text-left py-2 pr-4 font-semibold">Désignation</th>
                <th className="text-right py-2 px-4 font-semibold w-20">Qté</th>
                <th className="text-right py-2 px-4 font-semibold w-32">Prix unitaire</th>
                <th className="text-right py-2 pl-4 font-semibold w-32">Total</th>
              </tr>
            </thead>
            <tbody>
              {ventes.map((v) => {
                const ligneTotal = v.prix_unitaire_kmf * v.quantite;
                return (
                  <tr key={v.id_vente} className="border-b">
                    <td className="py-3 pr-4">{v.nom_produit}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{v.quantite}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{KMF(v.prix_unitaire_kmf)} KMF</td>
                    <td className="py-3 pl-4 text-right tabular-nums font-medium">{KMF(ligneTotal)} KMF</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Total */}
          <div className="flex justify-end mt-4">
            <div className="w-64">
              <div className="flex justify-between py-2 text-sm">
                <span className="text-gray-600">Sous-total ({ventes.length} article{ventes.length === 1 ? "" : "s"})</span>
                <span className="tabular-nums">{KMF(total)} KMF</span>
              </div>
              <div className="flex justify-between py-2 text-lg font-bold border-t-2 border-black">
                <span>Total à payer</span>
                <span className="tabular-nums">{KMF(total)} KMF</span>
              </div>
            </div>
          </div>

          {/* Pied */}
          <div className="mt-10 pt-6 border-t text-xs text-gray-500 space-y-1">
            <p>Cette facture regroupe les achats du {premiereDate.toLocaleDateString("fr-FR")} chez {entreprise?.nom_entreprise}.</p>
            <p>Émise électroniquement via DukaCom. Moyen de paiement convenu : espèces à la livraison ou MVola.</p>
            <p>Pour toute réclamation, contactez {entreprise?.nom_entreprise} au {entreprise?.whatsapp_num}.</p>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          @page { margin: 1.5cm; }
        }
      `}</style>
    </div>
  );
}
