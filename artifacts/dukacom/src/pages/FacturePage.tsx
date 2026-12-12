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

// Génère un numéro de facture stable depuis l'ID de la vente :
// FAC-AAAA-XXXX où XXXX = 4 premiers caractères hexa de l'ID.
function genererNumeroFacture(id: string, annee: number): string {
  const hex = id.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase().padEnd(4, "0");
  return `FAC-${annee}-${hex}`;
}

export default function FacturePage() {
  const [, params] = useRoute("/facture/:id");
  const [vente, setVente] = useState<VenteDoc | null>(null);
  const [entreprise, setEntreprise] = useState<EntrepriseDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!params?.id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      try {
        const v = await getVente(params.id);
        if (!v) {
          if (!cancelled) setNotFound(true);
          return;
        }
        const ent = await getEntreprise(v.id_entreprise_fk);
        if (!cancelled) {
          setVente(v);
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
  }, [params?.id]);

  // Le numéro de facture est déterministe (dérivé de l'ID de vente +
  // année), donc stable d'une impression à l'autre sans persistance.

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !vente) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
        <h1 className="text-2xl font-bold mb-2">Facture introuvable</h1>
        <p className="text-muted-foreground">Cette vente n'existe pas ou plus.</p>
      </div>
    );
  }

  const dateVente = vente.date_vente?.toDate?.() ?? new Date();
  const total = vente.prix_unitaire_kmf * vente.quantite;
  const annee = dateVente.getFullYear();
  const numeroFacture = vente.numero_facture || genererNumeroFacture(vente.id_vente!, annee);

  return (
    <div className="min-h-screen bg-background">
      {/* Barre d'action (masquée à l'impression) */}
      <div className="no-print sticky top-0 z-10 border-b bg-background/95 backdrop-blur py-3 print:hidden">
        <div className="container mx-auto px-4 flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">Facture {numeroFacture}</span>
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
              <p className="text-sm text-gray-600">Date : {dateVente.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</p>
            </div>
          </div>

          {/* Client */}
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Facturé à</p>
            <p className="font-semibold">{vente.nom_client || "Client"}</p>
            {vente.telephone_client && <p className="text-sm text-gray-600">{vente.telephone_client}</p>}
          </div>

          {/* Détail */}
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
              <tr className="border-b">
                <td className="py-3 pr-4">{vente.nom_produit}</td>
                <td className="py-3 px-4 text-right tabular-nums">{vente.quantite}</td>
                <td className="py-3 px-4 text-right tabular-nums">{KMF(vente.prix_unitaire_kmf)} KMF</td>
                <td className="py-3 pl-4 text-right tabular-nums font-medium">{KMF(total)} KMF</td>
              </tr>
            </tbody>
          </table>

          {/* Total */}
          <div className="flex justify-end mt-4">
            <div className="w-64">
              <div className="flex justify-between py-2 text-sm">
                <span className="text-gray-600">Sous-total</span>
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
            <p> Cette facture est émise électroniquement via DukaCom.</p>
            <p>Moyen de paiement convenu entre les parties : espèces à la livraison ou MVola.</p>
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
