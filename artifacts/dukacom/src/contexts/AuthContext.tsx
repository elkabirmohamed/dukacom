import { createContext, useContext, useEffect, useState } from "react";
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { createUserDoc, getUserDoc, UserDoc } from "@/lib/firestore-helpers";

interface AuthContextType {
  currentUser: User | null;
  userDoc: UserDoc | null;
  loading: boolean;
  /** Vrai quand l'utilisateur est connecté mais que son profil Firestore n'a pas pu être lu. */
  profileError: boolean;
  login: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  register: (email: string, nom: string, password: string, role: "visiteur" | "vendeur") => Promise<void>;
  logout: () => Promise<void>;
  refreshUserDoc: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);

  async function refreshUserDoc() {
    if (currentUser) {
      try {
        const doc = await getUserDoc(currentUser.uid);
        setUserDoc(doc);
        setProfileError(false);
      } catch (error) {
        console.error("Impossible de recharger le profil utilisateur :", error);
        setUserDoc(null);
        setProfileError(true);
      }
    }
  }

  useEffect(() => {
    // Si Firebase Auth tarde à s'initialiser (réseau instable, connexion
    // bloquée…), on libère l'affichage au bout de 12 s au lieu de laisser
    // une page blanche indéfiniment. Si l'authentification aboutit ensuite,
    // l'état se mettra à jour normalement.
    const gate = window.setTimeout(() => setLoading(false), 12_000);

    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUserDoc(null);
        setProfileError(false);
        setLoading(false);
        return;
      }

      try {
        const doc = await getUserDoc(user.uid);
        setUserDoc(doc);
        setProfileError(false);
      } catch (error) {
        // Une erreur de lecture du profil ne doit pas empêcher Firebase Auth
        // de terminer son initialisation ni bloquer les pages protégées :
        // on mémorise l'échec (profileError) pour que les pages concernées
        // puissent l'afficher au lieu de rediriger silencieusement.
        console.error("Impossible de charger le profil utilisateur :", error);
        setUserDoc(null);
        setProfileError(true);
      } finally {
        setLoading(false);
      }
    });
    return () => {
      clearTimeout(gate);
      unsub();
    };
  }, []);

  async function login(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function requestPasswordReset(email: string) {
    await sendPasswordResetEmail(auth, email);
  }

  async function register(
    email: string,
    nom: string,
    password: string,
    role: "visiteur" | "vendeur"
  ) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: nom });
    await createUserDoc(cred.user.uid, { email, nom, role });
  }

  async function logout() {
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userDoc,
        loading,
        profileError,
        login,
        requestPasswordReset,
        register,
        logout,
        refreshUserDoc,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
