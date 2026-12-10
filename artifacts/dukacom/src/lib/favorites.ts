import { useCallback, useEffect, useState } from "react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface FavoriteSnapshot {
  id: string;
  titre: string;
  prix_kmf: number;
  image_url: string;
  id_entreprise_fk: string;
  categorie?: string;
}

const STORAGE_KEY = "dukacom:favoris";

// ─── Lecture / écriture brute ────────────────────────────────────────────────

function readAll(): FavoriteSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x) => x && typeof x.id === "string");
  } catch {
    return [];
  }
}

function writeAll(items: FavoriteSnapshot[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    // Notifie les autres composants qu'un favori a changé (onglets / composants)
    window.dispatchEvent(new Event("dukacom:favoris-changed"));
  } catch {
    // ignore quota errors
  }
}

// ─── API publique ────────────────────────────────────────────────────────────

export function isFavorite(id: string): boolean {
  return readAll().some((f) => f.id === id);
}

export function getFavorites(): FavoriteSnapshot[] {
  return readAll();
}

export function addFavorite(snap: FavoriteSnapshot): void {
  const all = readAll();
  if (!all.some((f) => f.id === snap.id)) {
    writeAll([snap, ...all]);
  }
}

export function removeFavorite(id: string): void {
  writeAll(readAll().filter((f) => f.id !== id));
}

/**
 * Hook React qui réagit aux changements de favoris (cross-composant).
 * Renvoie la liste courante et un compteur, rafraîchis à chaque
 * modification (y compris depuis un autre composant).
 */
export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteSnapshot[]>([]);

  useEffect(() => {
    setFavorites(readAll());
    const onChange = () => setFavorites(readAll());
    window.addEventListener("dukacom:favoris-changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("dukacom:favoris-changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const toggle = useCallback((snap: FavoriteSnapshot) => {
    if (isFavorite(snap.id)) {
      removeFavorite(snap.id);
    } else {
      addFavorite(snap);
    }
    setFavorites(readAll());
  }, []);

  const isFav = useCallback(
    (id: string) => favorites.some((f) => f.id === id),
    [favorites],
  );

  return { favorites, count: favorites.length, toggle, isFav };
}
