import { useEffect, useState } from "react";
import { Star, Loader2, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  AvisDoc,
  ResumeAvis,
  calculerResumeAvis,
  createAvis,
  getAvisForEntreprise,
  Timestamp,
} from "@/lib/firestore-helpers";

function StarsDisplay({ note, size = 16 }: { note: number; size?: number }) {
  return (
    <span className="inline-flex items-center" aria-label={`${note.toFixed(1)} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={
            i <= Math.round(note)
              ? "fill-yellow-400 text-yellow-400"
              : "fill-muted text-muted-foreground/40"
          }
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

interface ShopReviewsProps {
  entrepriseId: string;
}

export default function ShopReviews({ entrepriseId }: ShopReviewsProps) {
  const { toast } = useToast();
  const { currentUser } = useAuth();
  const [avis, setAvis] = useState<AvisDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState(5);
  const [commentaire, setCommentaire] = useState("");
  const [nomAuteur, setNomAuteur] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await getAvisForEntreprise(entrepriseId);
        if (!cancelled) setAvis(data);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [entrepriseId]);

  const resume: ResumeAvis = calculerResumeAvis(avis);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      toast({ title: "Connexion requise", description: "Connectez-vous pour laisser un avis.", variant: "destructive" });
      return;
    }
    if (!commentaire.trim()) {
      toast({ title: "Commentaire vide", description: "Écrivez un commentaire avant d'envoyer.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const newId = await createAvis({
        id_entreprise_fk: entrepriseId,
        note,
        commentaire: commentaire.trim(),
        nom_auteur: nomAuteur.trim() || undefined,
        date_creation: Timestamp.now(),
      });
      setAvis((cur) => [
        { id_avis: newId, id_entreprise_fk: entrepriseId, note, commentaire: commentaire.trim(), nom_auteur: nomAuteur.trim() || undefined, date_creation: Timestamp.now() },
        ...cur,
      ]);
      toast({ title: "Avis publié", description: "Merci pour votre retour !" });
      setIsOpen(false);
      setCommentaire("");
      setNomAuteur("");
      setNote(5);
    } catch (err) {
      console.error(err);
      const code = (err as { code?: string })?.code || "";
      if (code.includes("permission-denied")) {
        toast({ title: "Permission refusée", description: "Déployez les règles Firestore (collection avis) pour activer les avis.", variant: "destructive" });
      } else {
        toast({ title: "Erreur", description: "Impossible de publier l'avis.", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            Avis de la boutique
            {resume.nombre > 0 && (
              <span className="flex items-center gap-1.5 text-base font-normal text-muted-foreground">
                <StarsDisplay note={resume.moyenne} size={16} />
                {resume.moyenne.toFixed(1)} ({resume.nombre})
              </span>
            )}
          </CardTitle>
          <CardDescription>
            {resume.nombre > 0
              ? `${resume.nombre} avis · moyenne ${resume.moyenne.toFixed(1)}/5`
              : "Pas encore d'avis. Soyez le premier à noter cette boutique."}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
          <MessageSquarePlus className="w-4 h-4 mr-2" />
          Laisser un avis
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex h-24 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : avis.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Star className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="font-medium text-foreground">Aucun avis pour le moment</p>
            <p className="text-sm mt-1">Partagez votre expérience pour aider les autres acheteurs.</p>
          </div>
        ) : (
          <ul className="space-y-4">
            {avis.slice(0, 10).map((a) => {
              const ms = a.date_creation?.toMillis?.() ?? 0;
              return (
                <li key={a.id_avis} className="border-b pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary text-sm">
                        {(a.nom_auteur?.[0] || "A").toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{a.nom_auteur || "Acheteur anonyme"}</p>
                        <p className="text-xs text-muted-foreground">
                          {ms ? new Date(ms).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) : ""}
                        </p>
                      </div>
                    </div>
                    <StarsDisplay note={a.note} size={14} />
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed pl-10">{a.commentaire}</p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Laisser un avis</DialogTitle>
            <DialogDescription>
              Votre avis est public et aide les autres acheteurs à choisir cette boutique.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Note</Label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${i} étoile${i > 1 ? "s" : ""}`}
                    onClick={() => setNote(i)}
                    className="p-1"
                  >
                    <Star
                      className={i <= note ? "fill-yellow-400 text-yellow-400" : "fill-muted text-muted-foreground/40"}
                      style={{ width: 28, height: 28 }}
                    />
                  </button>
                ))}
                <span className="ml-2 text-sm font-medium">{note}/5</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nom-avis">Votre nom (optionnel)</Label>
              <Input id="nom-avis" value={nomAuteur} onChange={(e) => setNomAuteur(e.target.value)} placeholder="Anonyme" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="commentaire-avis">Commentaire *</Label>
              <Textarea
                id="commentaire-avis"
                required
                rows={4}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                placeholder="Décrivez votre expérience avec cette boutique…"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={saving || !currentUser}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Publier l'avis
              </Button>
            </DialogFooter>
          </form>
          {!currentUser && (
            <Badge variant="outline" className="text-xs">Connectez-vous pour publier un avis.</Badge>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
