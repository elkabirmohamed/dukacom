import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Nom affiché dans le message d'erreur (ex. « l'espace administratif »). */
  section?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Filet de sécurité global : si une page (admin, tableau de bord, etc.)
 * rencontre une erreur de rendu, on affiche un message clair avec un
 * bouton « Réessayer » au lieu d'un écran blanc (React aurait sinon
 * démonté toute l'application).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Journalisé pour diagnostic (visible dans la console du navigateur).
    console.error("[DukaCom] Erreur de rendu interceptée :", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    const section = this.props.section || "cette page";

    return (
      <div className="container mx-auto px-4 py-16 flex justify-center">
        <Card className="max-w-lg w-full border-amber-200 bg-amber-50/50">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-amber-600" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">
                Impossible d'ouvrir {section}
              </h2>
              <p className="text-sm text-muted-foreground">
                Une erreur technique s'est produite pendant le chargement.
                Vos données ne sont pas affectées — réessayez ou rechargez la page.
              </p>
            </div>
            {this.state.error && (
              <p className="text-xs font-mono bg-muted rounded-md p-2 text-muted-foreground break-words">
                {this.state.error.message}
              </p>
            )}
            <div className="flex justify-center gap-3 pt-1">
              <Button onClick={this.handleRetry} className="gap-2">
                <RefreshCw className="w-4 h-4" />
                Réessayer
              </Button>
              <Button variant="outline" onClick={this.handleReload}>
                Recharger la page
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}

export default ErrorBoundary;
