import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFavorites, type FavoriteSnapshot } from "@/lib/favorites";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  product: FavoriteSnapshot;
  size?: "icon" | "sm";
  className?: string;
}

/**
 * Bouton cœur qui bascule l'état favori d'un produit.
 * L'état est persisté en localStorage et partagé entre tous les
 * composants (cloche du Navbar, page /favoris, cartes produit).
 */
export default function FavoriteButton({ product, size = "icon", className }: FavoriteButtonProps) {
  const { isFav, toggle } = useFavorites();
  const active = isFav(product.id);

  return (
    <Button
      variant="ghost"
      size={size}
      className={cn(
        size === "icon" && "h-9 w-9",
        active ? "text-red-500 hover:text-red-600" : "text-muted-foreground hover:text-red-500",
        className,
      )}
      aria-label={active ? "Retirer des favoris" : "Ajouter aux favoris"}
      aria-pressed={active}
      title={active ? "Retirer des favoris" : "Ajouter aux favoris"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(product);
      }}
    >
      <Heart className={cn("h-5 w-5", active && "fill-current")} />
    </Button>
  );
}
