// Ajustements de revenus de l'administrateur DukaCom.
//
// Principe : le revenu affiché dans l'admin est calculé depuis les
// transactions MVola validées. L'administrateur peut déduire des sommes
// qu'il a dépensées (ou ajouter une correction) sans toucher aux
// transactions : chaque opération est enregistrée comme un « ajustement »
// indépendant, réversible (supprimable) à tout moment.
//
// Stockage : champ `revenus_ajustements` du document config/global.
// Pourquoi ce document ? La collection config est déjà lisible par tous
// et écrivable par l'admin dans les règles Firestore en production —
// aucun changement de règles, aucune nouvelle collection : addition
// pure, zéro impact sur l'existant (l'onglet Configuration utilise déjà
// setDoc merge sur ce même document).
//
// Sécurité du chargement : si le document config/global n'existait pas
// encore, on le crée avec les champs minimum attendus par le chargement
// de l'espace admin (mvola_number + abonnement_mensuel_kmf), car celui-ci
// lit ces champs directement. En production le document existe déjà avec
// ces champs ; ce n'est qu'un filet de sécurité.

import {
  doc,
  getDoc,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export type SensAjustement = "diminution" | "augmentation";

export interface AjustementRevenu {
  id: string;
  montant_kmf: number;
  sens: SensAjustement;
  motif: string;
  date: Timestamp;
}

const CHAMP_AJUSTEMENTS = "revenus_ajustements";

// Valeurs de repli identiques à celles de getConfig() dans
// firestore-helpers.ts — utilisées uniquement si le document config/global
// devait être créé par l'ajustement (cas purement théorique en production).
const MVOLA_REPLI = "492 13 77";
const ABONNEMENT_REPLI = 5000;

function nouvelId(): string {
  return `aj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function versTimestamp(value: unknown): Timestamp {
  // Accepte un Timestamp Firestore natif ou { seconds } renvoyé par d'anciens clients.
  if (value && typeof value === "object" && typeof (value as { toMillis?: unknown }).toMillis === "function") {
    return value as Timestamp;
  }
  const seconds = (value as { seconds?: number } | null)?.seconds;
  return Timestamp.fromMillis(typeof seconds === "number" && seconds > 0 ? seconds * 1000 : Date.now());
}

/** Reconstruit la liste d'ajustements depuis les données brutes Firestore. */
function normaliser(value: unknown): AjustementRevenu[] {
  if (!Array.isArray(value)) return [];
  const liste: AjustementRevenu[] = [];
  value.forEach((raw, index) => {
    const montant = Math.round(Number((raw as { montant_kmf?: unknown })?.montant_kmf));
    if (!Number.isFinite(montant) || montant <= 0) return;
    liste.push({
      id: typeof (raw as { id?: unknown }).id === "string" && (raw as { id: string }).id
        ? (raw as { id: string }).id
        : `aj_${index}`,
      montant_kmf: montant,
      sens: (raw as { sens?: unknown }).sens === "augmentation" ? "augmentation" : "diminution",
      motif: typeof (raw as { motif?: unknown }).motif === "string" ? (raw as { motif: string }).motif : "",
      date: versTimestamp((raw as { date?: unknown }).date),
    });
  });
  return liste.sort((a, b) => a.date.toMillis() - b.date.toMillis());
}

/** Lit la liste des ajustements depuis config/global. */
export async function listerAjustementsRevenus(): Promise<AjustementRevenu[]> {
  const snap = await getDoc(doc(db, "config", "global"));
  if (!snap.exists()) return [];
  return normaliser(snap.data()?.[CHAMP_AJUSTEMENTS]);
}

/** Écrit la liste complète en préservant les autres champs de config/global. */
async function ecrireAjustements(ajustements: AjustementRevenu[]): Promise<void> {
  const snap = await getDoc(doc(db, "config", "global"));
  const existant = snap.exists() ? snap.data() : null;
  const payload: Record<string, unknown> = { [CHAMP_AJUSTEMENTS]: ajustements };
  if (!existant || existant.abonnement_mensuel_kmf == null) {
    // Filet de sécurité décrit en tête de fichier.
    payload.mvola_number = MVOLA_REPLI;
    payload.abonnement_mensuel_kmf = ABONNEMENT_REPLI;
  }
  await setDoc(doc(db, "config", "global"), payload, { merge: true });
}

export interface ParamsAjustement {
  montant_kmf: number;
  sens: SensAjustement;
  motif?: string;
}

/** Ajoute un ajustement (dépense à déduire ou correction à ajouter). */
export async function ajouterAjustementRevenu(params: ParamsAjustement): Promise<AjustementRevenu> {
  const montant = Math.round(Number(params.montant_kmf));
  if (!Number.isFinite(montant) || montant <= 0) {
    throw new Error("Montant invalide : indiquez un montant supérieur à 0.");
  }
  const existants = await listerAjustementsRevenus();
  const nouveau: AjustementRevenu = {
    id: nouvelId(),
    montant_kmf: montant,
    sens: params.sens === "augmentation" ? "augmentation" : "diminution",
    motif: (params.motif ?? "").trim().slice(0, 140),
    date: Timestamp.now(),
  };
  await ecrireAjustements([...existants, nouveau]);
  return nouveau;
}

/** Supprime un ajustement (annule la déduction / correction). */
export async function supprimerAjustementRevenu(id: string): Promise<void> {
  const existants = await listerAjustementsRevenus();
  await ecrireAjustements(existants.filter((a) => a.id !== id));
}
