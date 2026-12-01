import { createContext, useContext, useState, type ReactNode } from "react";
import type { User } from "@/lib/api";

/**
 * Logged-in user, kept in localStorage.
 * NOTE: the backend has no tokens yet (planned: JWT). Until then this is a
 * convenience session, not real security.
 */
interface AuthState {
  user: User | null;
  signIn: (u: User) => void;
  signOut: () => void;
}

const KEY = "pb-user";
const AuthContext = createContext<AuthState | null>(null);

function load(): User | null {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(load);
  const signIn = (u: User) => {
    setUser(u);
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* ignore */ }
  };
  const signOut = () => {
    setUser(null);
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  };
  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
