import { Link } from "wouter";
import { Heart, MessageCircle, Search, Store, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useFavorites } from "@/lib/favorites";

const KMF = (n: number) => n.toLocaleString("fr-FR");

export default function Favoris() {
  const { favorites, toggle } = useFavorites();

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
            <Heart className="h-8 w-8 text-red-500 fill-current" />
            Mes favoris
          </h1>
          <p className="text-muted-foreground mt-2">
            {favorites.length} produit{favorites.length === 1 ? "" : "s"} sauvegardé{favorites.length === 1 ? "" : "s"} sur cet appareil.
          </p>
        </header>

        {favorites.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-muted-foreground">
              <Heart className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-medium text-foreground text-lg">Aucun favori pour le moment</p>
              <p className="mt-1 mb-4">Cliquez sur le cœur d'un produit pour le retrouver ici.</p>
              <Button asChild>
                <Link href="/">
                  <Search className="w-4 h-4 mr-2" />
                  Parcourir le catalogue
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex justify-end mb-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => favorites.forEach((f) => toggle(f))}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Tout retirer
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {favorites.map((p) => (
                <Card key={p.id} className="flex flex-col overflow-hidden hover:shadow-lg transition-shadow">
                  <Link href={`/produit/${p.id}`} className="relative aspect-square bg-muted block">
                    <img
                      src={p.image_url}
                      alt={p.titre}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </Link>
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-semibold line-clamp-2 leading-tight">{p.titre}</h3>
                      <span className="font-bold text-primary whitespace-nowrap">{KMF(p.prix_kmf)} KMF</span>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 flex-1">
                    {p.categorie && (
                      <Badge variant="secondary" className="text-xs">{p.categorie}</Badge>
                    )}
                  </CardContent>
                  <CardFooter className="p-4 pt-0 gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="text-red-500 hover:bg-red-50"
                      aria-label="Retirer des favoris"
                      onClick={() => toggle(p)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                    <Button asChild className="flex-1 bg-[hsl(var(--whatsapp))] hover:bg-[hsl(var(--whatsapp))/0.9] text-white">
                      <Link href={`/produit/${p.id}`}>
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Commander
                      </Link>
                    </Button>
                    <Button variant="outline" size="icon" asChild title="Voir la boutique">
                      <Link href={`/boutique/${p.id_entreprise_fk}`}>
                        <Store className="w-4 h-4" />
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
