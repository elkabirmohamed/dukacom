import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, AlertTriangle, Star, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  EntrepriseDoc,
  ProduitDoc,
  AvisDoc,
  daysUntilExpiration,
} from "@/lib/firestore-helpers";

export interface NotifItem {
  id: string;
  type: "abonnement" | "avis" | "stock";
  titre: string;
  description: string;
  date: number; // ms
  icon: typeof Bell;
  couleur: string;
}

interface NotificationBellProps {
  entreprise: EntrepriseDoc;
  produits: ProduitDoc[];
  avis?: AvisDoc[];
}

/**
 * Cloche de notifications pour le tableau de bord vendeur.
 *
 * Calcule des alertes utiles :
 *  - Abonnement : expire dans moins de 7 jours / expiré
 *  - Avis : avis récents (derniers 7 jours) non encore vus
 *  - Stock : produits en rupture ou stock faible
 *
 * Affiche un badge avec le nombre de notifications non lues. Au clic,
 * ouvre un popover listant les alertes. Demande aussi la permission
 * Notification API du navigateur et envoie une notification native
 * pour l'alerte la plus importante (si permission accordée).
 */
export default function NotificationBell({ entreprise, produits, avis = [] }: NotificationBellProps) {
  const [lastSeenAvisCount, setLastSeenAvisCount] = useState<number>(0);
  const [open, setOpen] = useState(false);
  const notifShownRef = useRef<string | null>(null);

  const notifs = useMemo<NotifItem[]>(() => {
    const items: NotifItem[] = [];
    const now = Date.now();
    const WEEK = 7 * 24 * 60 * 60 * 1000;

    // 1. Abonnement
    if (entreprise.date_expiration_abonnement) {
      const days = daysUntilExpiration(entreprise.date_expiration_abonnement);
      if (entreprise.statut_abonnement === "suspendu") {
        items.push({
          id: "abonnement-suspendu",
          type: "abonnement",
          titre: "Abonnement suspendu",
          description: "Votre boutique n'est plus visible. Renouvelez via MVola pour la réactiver.",
          date: now,
          icon: AlertTriangle,
          couleur: "text-destructive",
        });
      } else if (days <= 7) {
        items.push({
          id: `abonnement-${days}j`,
          type: "abonnement",
          titre: days === 0 ? "Abonnement expire aujourd'hui" : `Abonnement expire dans ${days} jour${days === 1 ? "" : "s"}`,
          description: "Renouvelez votre abonnement pour garder votre boutique visible.",
          date: now,
          icon: AlertTriangle,
          couleur: days <= 3 ? "text-destructive" : "text-orange-500",
        });
      }
    }

    // 2. Avis récents (7 derniers jours) non vus
    const recentAvis = avis.filter((a) => {
      const ms = a.date_creation?.toMillis?.() ?? 0;
      return ms > 0 && now - ms < WEEK;
    });
    const newAvisCount = Math.max(0, avis.length - lastSeenAvisCount);
    if (newAvisCount > 0) {
      items.push({
        id: `avis-${newAvisCount}`,
        type: "avis",
        titre: `${newAvisCount} nouvel avis${newAvisCount > 1 ? "s" : ""}`,
        description: recentAvis[0]
          ? `« ${recentAvis[0].commentaire.slice(0, 60)}… »`
          : "Consultez les avis de votre boutique.",
        date: recentAvis[0]?.date_creation?.toMillis?.() ?? now,
        icon: Star,
        couleur: "text-yellow-500",
      });
    }

    // 3. Stock : ruptures + stock faible
    const ruptures = produits.filter(
      (p) => typeof p.stock_quantite === "number" && p.stock_quantite <= 0,
    );
    const faibles = produits.filter(
      (p) => typeof p.stock_quantite === "number" && p.stock_quantite > 0 && p.stock_quantite < 5,
    );
    if (ruptures.length > 0) {
      items.push({
        id: `rupture-${ruptures.length}`,
        type: "stock",
        titre: `${ruptures.length} produit${ruptures.length > 1 ? "s" : ""} en rupture`,
        description: ruptures.map((p) => p.titre).slice(0, 3).join(", "),
        date: now,
        icon: TrendingDown,
        couleur: "text-destructive",
      });
    }
    if (faibles.length > 0) {
      items.push({
        id: `stock-faible-${faibles.length}`,
        type: "stock",
        titre: `${faibles.length} stock${faibles.length > 1 ? "s" : ""} faible${faibles.length > 1 ? "s" : ""}`,
        description: faibles.map((p) => `${p.titre} (${p.stock_quantite})`).slice(0, 3).join(", "),
        date: now,
        icon: AlertTriangle,
        couleur: "text-orange-500",
      });
    }

    return items.sort((a, b) => b.date - a.date);
  }, [entreprise, produits, avis, lastSeenAvisCount]);

  // Quand le popover s'ouvre, on marque les avis comme vus.
  useEffect(() => {
    if (open && avis.length > lastSeenAvisCount) {
      setLastSeenAvisCount(avis.length);
    }
  }, [open, avis.length, lastSeenAvisCount]);

  // Notification native du navigateur pour l'alerte la plus importante
  // (une seule fois par session pour éviter le spam).
  useEffect(() => {
    if (notifs.length === 0) return;
    if (notifShownRef.current === notifs[0].id) return;
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        try {
          new Notification("DukaCom — " + notifs[0].titre, {
            body: notifs[0].description,
          });
          notifShownRef.current = notifs[0].id;
        } catch {
          // ignore
        }
      }
    }
  }, [notifs]);

  const requestPermission = () => {
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  };

  const unread = notifs.filter((n) => n.type !== "stock").length; // les alertes stock sont informatives

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-10 w-10"
          aria-label={`${notifs.length} notification${notifs.length === 1 ? "" : "s"}`}
          onClick={requestPermission}
        >
          <Bell className="h-5 w-5" />
          {notifs.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground">
              {notifs.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="border-b px-4 py-3">
          <p className="font-semibold text-sm">Notifications</p>
          <p className="text-xs text-muted-foreground">{notifs.length} alerte{notifs.length === 1 ? "" : "s"}</p>
        </div>
        {notifs.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
            Tout est à jour.
          </div>
        ) : (
          <ul className="max-h-80 overflow-y-auto divide-y">
            {notifs.map((n) => {
              const Icon = n.icon;
              return (
                <li key={n.id} className="px-4 py-3 flex gap-3">
                  <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${n.couleur}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-tight">{n.titre}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {typeof window !== "undefined" && "Notification" in window && Notification.permission === "default" && (
          <div className="border-t px-4 py-2">
            <Button variant="outline" size="sm" className="w-full text-xs" onClick={requestPermission}>
              Activer les notifications du navigateur
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
