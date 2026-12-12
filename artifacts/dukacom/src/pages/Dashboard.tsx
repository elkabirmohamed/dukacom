import { useState, useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import ShopDashboardOverview from "@/components/dashboard/ShopDashboardOverview";
import VentesComptabilite from "@/components/dashboard/VentesComptabilite";
import GestionStocks from "@/components/dashboard/GestionStocks";
import NotificationBell from "@/components/dashboard/NotificationBell";
import {
  EntrepriseDoc,
  ProduitDoc,
  ConfigDoc,
  getEntrepriseByOwner,
  getProduitsForEntreprise,
  getConfig,
  updateEntreprise,
  createProduit,
  updateProduit,
  deleteProduit,
  createTransaction,
  daysUntilExpiration,
  serverTimestamp,
  Timestamp,
} from "@/lib/firestore-helpers";
import { uploadToCloudinary, uploadImage, uploadFile, deleteFile } from "@/lib/storage-helpers";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Edit, Trash2, CalendarClock, UploadCloud, AlertTriangle, Store, MapPin, Save, Search, Copy } from "lucide-react";
import { DUKACOM_SITE_URL } from "@/lib/whatsapp";

const CATEGORIES = ["Alimentation", "Vêtements", "Électronique", "Meubles", "Santé & Beauté", "Agriculture", "Construction", "Services", "Automobile", "Divers"];

export default function Dashboard() {
  const { currentUser, userDoc, loading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [entreprise, setEntreprise] = useState<EntrepriseDoc | null>(null);
  const [produits, setProduits] = useState<ProduitDoc[]>([]);
  const [config, setConfig] = useState<ConfigDoc | null>(null);
  
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [productSearch, setProductSearch] = useState("");

  // State for Mvola payment
  const [refMvola, setRefMvola] = useState("");
  const [recuFile, setRecuFile] = useState<File | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);

  // State for Product modal
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProduitDoc | null>(null);
  const [prodTitre, setProdTitre] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodPrix, setProdPrix] = useState("");
  const [prodCat, setProdCat] = useState("");
  const [prodStock, setProdStock] = useState("0");
  const [prodQuantiteMin, setProdQuantiteMin] = useState("1");
  const [prodRayon, setProdRayon] = useState("");
  const [prodImage, setProdImage] = useState<File | null>(null);
  const [prodImagePreview, setProdImagePreview] = useState("");
  const [prodExtraImages, setProdExtraImages] = useState<File[]>([]);
  const [prodExtraPreviews, setProdExtraPreviews] = useState<string[]>([]);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // State for company profile
  const [profileNom, setProfileNom] = useState("");
  const [profileDescription, setProfileDescription] = useState("");
  const [profileWhatsapp, setProfileWhatsapp] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileVille, setProfileVille] = useState("");
  const [profileAdresse, setProfileAdresse] = useState("");
  const [profileCategorie, setProfileCategorie] = useState("");
  const [profileLogo, setProfileLogo] = useState<File | null>(null);
  const [profileLogoPreview, setProfileLogoPreview] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const filteredProduits = useMemo(() => {
    const query = productSearch.trim().toLocaleLowerCase("fr");
    if (!query) return produits;

    return produits.filter((product) =>
      [product.titre, product.description, product.categorie || ""]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(query),
    );
  }, [produits, productSearch]);

  // Initial load
  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      if (!currentUser) {
        if (!cancelled) setLocation("/connexion");
        return;
      }

      // Ne pas rediriger pendant un état transitoire où Firebase Auth est
      // prêt mais où le document users n'a pas encore été relu. La lecture de
      // l'entreprise est déjà protégée par l'UID Firebase côté Firestore.
      if (userDoc && userDoc.role !== "vendeur") {
        if (!cancelled) setLocation("/connexion");
        return;
      }
      
      try {
        const ent = await getEntrepriseByOwner(currentUser.uid);
        if (!ent) {
          if (!cancelled) setLocation("/configuration-entreprise");
          return;
        }
        
        const [prods, conf] = await Promise.all([
          getProduitsForEntreprise(ent.id_entreprise!),
          getConfig()
        ]);
        
        if (!cancelled) {
          setEntreprise(ent);
          setProduits(prods);
          setConfig(conf);
          setProfileNom(ent.nom_entreprise);
          setProfileDescription(ent.description);
          setProfileWhatsapp(ent.whatsapp_num);
          setProfileEmail(ent.email_contact || "");
          setProfileVille(ent.ville);
          setProfileAdresse(ent.adresse || "");
          setProfileCategorie(ent.categorie || "");
          setProfileLogoPreview(ent.logo_url);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          toast({
            title: "Erreur",
            description: "Impossible de charger les données de votre entreprise et de vos produits.",
            variant: "destructive",
          });
        }
      } finally {
        if (!cancelled) setIsLoadingData(false);
      }
    }
    
    if (!loading) loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [currentUser, userDoc, loading, setLocation, toast]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entreprise?.id_entreprise) return;

    setIsSavingProfile(true);
    try {
      let logoUrl = entreprise.logo_url;
      if (profileLogo) {
        logoUrl = await uploadToCloudinary(
          profileLogo,
          `logos/${entreprise.uid_proprietaire || currentUser?.uid}/${Date.now()}`,
        );
      }

      const profileData = {
        nom_entreprise: profileNom.trim(),
        description: profileDescription.trim(),
        whatsapp_num: profileWhatsapp.trim(),
        email_contact: profileEmail.trim(),
        logo_url: logoUrl,
        ville: profileVille,
        adresse: profileAdresse.trim(),
        categorie: profileCategorie,
      };

      await updateEntreprise(entreprise.id_entreprise, profileData);
      setEntreprise((current) => current ? { ...current, ...profileData } : current);
      setProfileLogo(null);
      setProfileLogoPreview(logoUrl);
      toast({ title: "Profil mis à jour", description: "Les informations de votre boutique ont été enregistrées." });
    } catch (err) {
      console.error(err);
      toast({
        title: "Erreur",
        description: "Impossible d'enregistrer les informations de la boutique.",
        variant: "destructive",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCopyLink = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Lien copié", description: `${label} copié dans le presse-papiers.` });
    } catch (err) {
      console.error(err);
      toast({
        title: "Copie impossible",
        description: "Autorisez l’accès au presse-papiers puis réessayez.",
        variant: "destructive",
      });
    }
  };

  const handleMvolaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const reference = refMvola.trim();
    if (!entreprise?.id_entreprise) {
      toast({
        title: "Boutique introuvable",
        description: "Rechargez la page puis réessayez.",
        variant: "destructive",
      });
      return;
    }
    if (!reference) {
      toast({
        title: "Référence manquante",
        description: "Saisissez la référence de votre transaction MVola.",
        variant: "destructive",
      });
      return;
    }
    if (!recuFile) {
      toast({
        title: "Reçu manquant",
        description: "Choisissez la photo de votre reçu MVola.",
        variant: "destructive",
      });
      return;
    }
    if (!recuFile.type.startsWith("image/")) {
      toast({
        title: "Format non pris en charge",
        description: "Sélectionnez une image du reçu au format JPG, PNG ou WebP.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmittingPayment(true);
    let stage: "upload" | "save" = "upload";
    try {
      const recuPath = `recus/${entreprise.id_entreprise}/${Date.now()}`;
      const recuUrl = await uploadFile(recuFile, recuPath);

      stage = "save";
      await createTransaction({
        id_entreprise_fk: entreprise.id_entreprise,
        reference_mvola: reference,
        recu_file_url: recuUrl,
        date_soumission: serverTimestamp() as Timestamp,
        statut_validation: "en_attente"
      });

      setPaymentSubmitted(true);
      toast({
        title: "Demande envoyée",
        description: "Votre référence MVola et la photo du reçu ont été transmises à l’administrateur.",
      });
    } catch (err) {
      console.error(
        stage === "upload" ? "Échec du téléversement du reçu :" : "Échec de l'enregistrement de la demande :",
        err,
      );
      toast({
        title: stage === "upload" ? "Envoi du reçu impossible" : "Demande non enregistrée",
        description:
          stage === "upload"
            ? "La photo n’a pas pu être téléversée. Vérifiez votre connexion et réessayez."
            : "Le reçu a été téléversé, mais la demande n’a pas été enregistrée. Réessayez.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const openProductModal = (product?: ProduitDoc) => {
    if (product) {
      setEditingProduct(product);
      setProdTitre(product.titre);
      setProdDesc(product.description);
      setProdPrix(product.prix_kmf.toString());
      setProdCat(product.categorie || "");
      setProdStock(
        typeof product.stock_quantite === "number"
          ? String(product.stock_quantite)
          : "0"
      );
      setProdQuantiteMin(
        typeof product.quantite_min_commande === "number" && product.quantite_min_commande > 1
          ? String(product.quantite_min_commande)
          : "1"
      );
      setProdRayon(product.rayon || "");
      setProdImagePreview(product.image_url);
      setProdExtraPreviews(product.images_url || []);
    } else {
      setEditingProduct(null);
      setProdTitre("");
      setProdDesc("");
      setProdPrix("");
      setProdCat(entreprise?.categorie || "");
      setProdStock("0");
      setProdQuantiteMin("1");
      setProdRayon("");
      setProdImagePreview("");
      setProdExtraPreviews([]);
    }
    setProdImage(null);
    setProdExtraImages([]);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entreprise || !entreprise.id_entreprise) return;
    
    if (!editingProduct && !prodImage) {
      toast({ title: "Erreur", description: "Veuillez fournir une image pour le produit.", variant: "destructive" });
      return;
    }
    
    setIsSavingProduct(true);
    try {
      let imageUrl = editingProduct?.image_url || "";
      
      if (prodImage) {
        const path = `produits/${entreprise.id_entreprise}/${Date.now()}`;
        imageUrl = await uploadImage(prodImage, path);
      }

      // Téléversement des photos supplémentaires (galerie).
      const uploadedExtra: string[] = [];
      for (let i = 0; i < prodExtraImages.length; i++) {
        const file = prodExtraImages[i];
        const path = `produits/${entreprise.id_entreprise}/${Date.now()}-${i + 1}`;
        const url = await uploadImage(file, path);
        uploadedExtra.push(url);
      }
      // Les aperçus sans File correspondant sont les anciennes URLs déjà
      // en ligne (conservées). On fusionne anciennes + nouvelles téléversées.
      const existingExtra = prodExtraPreviews.slice(0, prodExtraPreviews.length - prodExtraImages.length);
      const imagesUrl = [...existingExtra, ...uploadedExtra];

      const stockQuantite = Math.max(0, parseInt(prodStock, 10) || 0);
      const quantiteMinCommande = Math.max(1, parseInt(prodQuantiteMin, 10) || 1);
      const rayon = prodRayon.trim();

      const prodData = {
        id_entreprise_fk: entreprise.id_entreprise,
        titre: prodTitre,
        description: prodDesc,
        prix_kmf: parseInt(prodPrix, 10),
        categorie: prodCat,
        image_url: imageUrl,
        stock_quantite: stockQuantite,
        quantite_min_commande: quantiteMinCommande,
        rayon: rayon || undefined,
        images_url: imagesUrl.length > 0 ? imagesUrl : [],
      };

      if (editingProduct && editingProduct.id_produit) {
        await updateProduit(editingProduct.id_produit, prodData);
        setProduits(produits.map(p => p.id_produit === editingProduct.id_produit ? { ...p, ...prodData } as ProduitDoc : p));
        toast({ title: "Succès", description: "Produit modifié." });
      } else {
        const newId = await createProduit({
          ...prodData,
          date_creation: serverTimestamp() as Timestamp
        });
        setProduits([{ ...prodData, id_produit: newId, date_creation: Timestamp.now() } as ProduitDoc, ...produits]);
        toast({ title: "Succès", description: "Produit ajouté." });
      }
      setIsProductModalOpen(false);
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Impossible d'enregistrer le produit.", variant: "destructive" });
    } finally {
      setIsSavingProduct(false);
    }
  };

  // Met à jour l'état local `produits` quand un stock change (depuis
  // Gestion des stocks ou après l'enregistrement d'une vente). Firestore
  // a déjà été mis à jour par l'appelant ; on ne fait que synchroniser l'UI.
  const handleStockChange = (id: string, nouvelleQuantite: number) => {
    setProduits(produits.map(p =>
      p.id_produit === id
        ? { ...p, stock_quantite: nouvelleQuantite } as ProduitDoc
        : p
    ));
  };

  const handleDeleteProduct = async (id: string, imageUrl: string) => {
    if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) return;
    try {
      await deleteProduit(id);
      await deleteFile(imageUrl);
      setProduits(produits.filter(p => p.id_produit !== id));
      toast({ title: "Succès", description: "Produit supprimé." });
    } catch (err) {
      console.error(err);
      toast({ title: "Erreur", description: "Impossible de supprimer le produit.", variant: "destructive" });
    }
  };

  if (loading || isLoadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!entreprise || !config) return null;

  // Render Mvola Payment Screen if suspended
  if (entreprise.statut_abonnement === "suspendu") {
    return (
      <div className="container mx-auto px-4 py-12 max-w-2xl">
        <Card className="border-destructive border-2">
          <CardHeader className="text-center bg-destructive/5 pb-8">
            <AlertTriangle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <CardTitle className="text-2xl text-destructive">Abonnement Expiré</CardTitle>
            <CardDescription className="text-lg mt-4 text-foreground">
              Votre période gratuite ou votre dernier abonnement est terminé.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {paymentSubmitted ? (
              <div className="text-center p-8 bg-green-50 rounded-lg">
                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">✅</div>
                <h3 className="text-xl font-bold text-green-800 mb-2">Demande envoyée</h3>
                <p className="text-green-700">
                  Votre demande a été soumise. L'administrateur vérifiera et activera votre compte dans les plus brefs délais.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-4 bg-muted rounded-lg text-center leading-relaxed text-foreground">
                  Votre période gratuite est terminée. Pour continuer à publier vos produits ce mois-ci, veuillez envoyer votre abonnement mensuel de <span className="font-bold text-primary">{config.abonnement_mensuel_kmf.toLocaleString()} KMF</span> par MVola au numéro suivant : <span className="font-bold text-primary text-lg">{config.mvola_number}</span>. Une fois le transfert effectué, veuillez remplir le formulaire ci-dessous.
                </div>

                <form onSubmit={handleMvolaSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="ref">Référence de la transaction MVola</Label>
                    <Input 
                      id="ref" 
                      required 
                      value={refMvola} 
                      onChange={(e) => setRefMvola(e.target.value)} 
                      placeholder="Ex: 023456789"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="recu">Photo du reçu de paiement</Label>
                    <Input 
                      id="recu" 
                      type="file" 
                      accept="image/*"
                      required 
                      onChange={(e) => setRecuFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  
                  <Button type="submit" className="w-full mt-4" disabled={isSubmittingPayment}>
                    {isSubmittingPayment && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Soumettre le reçu
                  </Button>
                </form>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const daysLeft = daysUntilExpiration(entreprise.date_expiration_abonnement);
  const isUrgent = daysLeft < 7;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-3">
          <NotificationBell entreprise={entreprise} produits={produits} />
          <div>
            <h1 className="text-3xl font-bold">Tableau de bord</h1>
            <p className="text-muted-foreground">Bienvenue, {entreprise.nom_entreprise}</p>
          </div>
        </div>
        
        <div className={`flex items-center gap-4 p-4 rounded-xl shadow-sm ${isUrgent ? 'bg-destructive/10 text-destructive border border-destructive/20' : 'bg-primary/10 text-primary border border-primary/20'}`}>
          <CalendarClock className="w-8 h-8" />
          <div>
            <div className="text-sm font-semibold uppercase tracking-wider opacity-80">Jours restants</div>
            <div className="text-2xl font-bold leading-none">{daysLeft} jours</div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-[760px] mb-8 md:grid-cols-5">
          <TabsTrigger value="overview">Vue d’ensemble</TabsTrigger>
          <TabsTrigger value="ventes">Ventes & Comptabilité</TabsTrigger>
          <TabsTrigger value="stocks">Gestion des stocks</TabsTrigger>
          <TabsTrigger value="produits">Mes Produits</TabsTrigger>
          <TabsTrigger value="profil">Profil Entreprise</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview" className="space-y-6">
          {entreprise.id_entreprise && (
            <ShopDashboardOverview
              entreprise={entreprise}
              produits={produits}
              daysLeft={daysLeft}
              shopUrl={`${DUKACOM_SITE_URL}/boutique/${encodeURIComponent(entreprise.id_entreprise)}`}
              onAddProduct={() => openProductModal()}
              onCopyLink={handleCopyLink}
            />
          )}
        </TabsContent>

        <TabsContent value="ventes" className="space-y-6">
          {entreprise.id_entreprise && (
            <VentesComptabilite
              entreprise={entreprise}
              produits={produits}
              onStockChange={handleStockChange}
            />
          )}
        </TabsContent>

        <TabsContent value="stocks" className="space-y-6">
          <GestionStocks
            produits={produits}
            onAjouterProduit={() => openProductModal()}
            onStockChange={handleStockChange}
          />
        </TabsContent>

        <TabsContent value="produits" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 w-full sm:max-w-md">
              <Label htmlFor="dashboard-product-search" className="text-sm font-medium">
                Rechercher dans vos produits
              </Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="dashboard-product-search"
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Nom, description ou catégorie"
                  className="pl-9"
                />
              </div>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {filteredProduits.length} résultat{filteredProduits.length === 1 ? "" : "s"} sur {produits.length}
              </p>
            </div>
            <Button onClick={() => openProductModal()}>
              <Plus className="w-4 h-4 mr-2" /> Ajouter un produit
            </Button>
          </div>
          
          {produits.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
                <Store className="w-12 h-12 mb-4 opacity-20" />
                <h3 className="text-lg font-medium text-foreground">Aucun produit</h3>
                <p className="mb-6">Vous n'avez pas encore ajouté de produits à votre vitrine.</p>
                <Button variant="outline" onClick={() => openProductModal()}>Commencer à vendre</Button>
              </CardContent>
            </Card>
          ) : filteredProduits.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
                <Search className="w-10 h-10 mb-4 opacity-30" />
                <h3 className="text-lg font-medium text-foreground">Aucun résultat</h3>
                <p className="mb-5">Aucun produit ne correspond à « {productSearch} ».</p>
                <Button variant="outline" onClick={() => setProductSearch("")}>Effacer la recherche</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProduits.map((p) => (
                <Card key={p.id_produit} className="overflow-hidden flex flex-col">
                  <div className="aspect-square w-full bg-muted relative">
                    <img src={p.image_url} alt={p.titre} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </div>
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start">
                      <h3 className="font-semibold line-clamp-1" title={p.titre}>{p.titre}</h3>
                      <span className="font-bold text-primary">{p.prix_kmf.toLocaleString()} KMF</span>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-0 flex-1">
                    <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>
                  </CardContent>
                  <CardFooter className="p-4 pt-0 gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => openProductModal(p)}>
                      <Edit className="w-4 h-4 mr-2" /> Modifier
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Copier le lien du produit ${p.titre}`}
                      disabled={!p.id_produit}
                      onClick={() => p.id_produit && handleCopyLink(
                        `${DUKACOM_SITE_URL}/produit/${encodeURIComponent(p.id_produit)}`,
                        `Lien de ${p.titre}`,
                      )}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteProduct(p.id_produit!, p.image_url)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        
        <TabsContent value="profil">
          <Card>
            <CardHeader>
              <CardTitle>Informations de la boutique</CardTitle>
              <CardDescription>Mettez à jour les détails visibles par vos clients.</CardDescription>
            </CardHeader>
            <form onSubmit={handleSaveProfile}>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="profileNom">Nom de l'entreprise *</Label>
                    <Input
                      id="profileNom"
                      required
                      value={profileNom}
                      onChange={(e) => setProfileNom(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profileWhatsapp">Numéro WhatsApp *</Label>
                    <Input
                      id="profileWhatsapp"
                      required
                      value={profileWhatsapp}
                      onChange={(e) => setProfileWhatsapp(e.target.value)}
                      placeholder="+269..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profileEmail">Email de contact</Label>
                    <Input
                      id="profileEmail"
                      type="email"
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profileVille">Ville *</Label>
                    <Select value={profileVille} onValueChange={setProfileVille}>
                      <SelectTrigger id="profileVille">
                        <SelectValue placeholder="Sélectionnez une ville" />
                      </SelectTrigger>
                      <SelectContent>
                        {["Moroni", "Mutsamudu", "Fomboni", "Domoni", "Sima", "Ouani", "Mitsoudjé", "Mitsamiouli", "Bandamaji", "Ntsoudjini"].map((ville) => (
                          <SelectItem key={ville} value={ville}>{ville}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profileAdresse">Adresse / Localisation</Label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="profileAdresse"
                        className="pl-9"
                        value={profileAdresse}
                        onChange={(e) => setProfileAdresse(e.target.value)}
                        placeholder="Ex : Volo-Volo, Moroni"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Catégorie principale *</Label>
                    <Select value={profileCategorie} onValueChange={setProfileCategorie}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionnez une catégorie" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((categorie) => (
                          <SelectItem key={categorie} value={categorie}>{categorie}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profileDescription">Description de l'activité *</Label>
                  <Textarea
                    id="profileDescription"
                    required
                    rows={4}
                    value={profileDescription}
                    onChange={(e) => setProfileDescription(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profileLogo">Logo de l'entreprise</Label>
                  <div className="flex items-center gap-4">
                    {profileLogoPreview && (
                      <div className="w-20 h-20 rounded-full overflow-hidden border shrink-0">
                        <img src={profileLogoPreview} alt="Aperçu du logo" className="w-full h-full object-cover" />
                      </div>
                    )}
                    <Input
                      id="profileLogo"
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setProfileLogo(file);
                          setProfileLogoPreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" disabled={isSavingProfile}>
                  {isSavingProfile ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Enregistrer les modifications
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Product Modal */}
      <Dialog open={isProductModalOpen} onOpenChange={setIsProductModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Modifier le produit" : "Ajouter un produit"}</DialogTitle>
            <DialogDescription>
              Remplissez les détails du produit. Assurez-vous d'avoir une belle image.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="titre">Nom du produit *</Label>
                <Input id="titre" required value={prodTitre} onChange={(e) => setProdTitre(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prix">Prix (en KMF) *</Label>
                <Input id="prix" type="number" min="0" required value={prodPrix} onChange={(e) => setProdPrix(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stock">Quantité en stock *</Label>
                <Input
                  id="stock"
                  type="number"
                  min="0"
                  required
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  placeholder="Ex : 10"
                />
                <p className="text-xs text-muted-foreground">
                  Saisissez 0 si le produit est en rupture. Ce stock est suivi dans l’onglet « Gestion des stocks ».
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="qte-min">Quantité minimum de commande (B2B)</Label>
                <Input
                  id="qte-min"
                  type="number"
                  min="1"
                  value={prodQuantiteMin}
                  onChange={(e) => setProdQuantiteMin(e.target.value)}
                  placeholder="1"
                />
                <p className="text-xs text-muted-foreground">
                  Vente en gros : impose un nombre minimum d’unités par commande (1 = pas de minimum).
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cat">Catégorie</Label>
                <Select value={prodCat} onValueChange={setProdCat}>
                  <SelectTrigger id="cat">
                    <SelectValue placeholder="Catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rayon">Rayon dans la boutique</Label>
                <Input
                  id="rayon"
                  list="rayons-list"
                  value={prodRayon}
                  onChange={(e) => setProdRayon(e.target.value)}
                  placeholder="Ex : Boissons, Maillots, Épicerie…"
                />
                <datalist id="rayons-list">
                  {Array.from(new Set(produits.map(p => p.rayon).filter(Boolean) as string[])).map(r => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
                <p className="text-xs text-muted-foreground">
                  Organisez vos produits en sections (rayons) sur votre page boutique — utile pour supermarchés et grandes boutiques.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="desc">Description *</Label>
              <Textarea id="desc" required rows={3} value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Image du produit {!editingProduct && "*"}</Label>
              <div className="flex items-center gap-4">
                {prodImagePreview && (
                  <div className="w-24 h-24 rounded-lg overflow-hidden border">
                    <img src={prodImagePreview} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
                <Input 
                  type="file" 
                  accept="image/*" 
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setProdImage(file);
                      setProdImagePreview(URL.createObjectURL(file));
                    }
                  }} 
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Photos supplémentaires (galerie)</Label>
              <p className="text-xs text-muted-foreground">
                Ajoutez jusqu'à 5 photos supplémentaires. Elles s'affichent en galerie sur la page produit.
              </p>
              {prodExtraPreviews.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {prodExtraPreviews.map((url, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border">
                      <img src={url} alt={`Photo ${i + 2}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        className="absolute top-0 right-0 bg-destructive text-white rounded-bl-md p-0.5"
                        aria-label="Supprimer cette photo"
                        onClick={() => {
                          setProdExtraPreviews(prodExtraPreviews.filter((_, idx) => idx !== i));
                          if (i >= prodExtraPreviews.length - prodExtraImages.length) {
                            const fileIdx = i - (prodExtraPreviews.length - prodExtraImages.length);
                            setProdExtraImages(prodExtraImages.filter((_, idx) => idx !== fileIdx));
                          }
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {prodExtraPreviews.length < 5 && (
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []).slice(0, 5 - prodExtraPreviews.length);
                    if (files.length === 0) return;
                    setProdExtraImages([...prodExtraImages, ...files]);
                    setProdExtraPreviews([...prodExtraPreviews, ...files.map((f) => URL.createObjectURL(f))]);
                  }}
                />
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsProductModalOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={isSavingProduct}>
                {isSavingProduct && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
