"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/src/lib/api";
import type { AuthResponse, User } from "@/src/lib/types";

interface Tokens { access_token: string; refresh_token: string; }

interface AuthContextValue {
  user: User | null;
  tokens: Tokens | null;
  isLoading: boolean;
  login: (usernameOrEmail: string, password: string) => Promise<void>;
  register: (data: { username: string; email: string; password: string; display_name?: string }) => Promise<void>;
  logout: () => void;
  setTokens: (access: string, refresh: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function saveTokens(r: AuthResponse) {
  localStorage.setItem("access_token", r.access_token);
  localStorage.setItem("refresh_token", r.refresh_token);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [tokens, setTokensState] = useState<Tokens | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const access = localStorage.getItem("access_token");
    const refresh = localStorage.getItem("refresh_token");
    if (!access) { setIsLoading(false); return; }

    api.getMe()
      .then(u => { setUser(u); setTokensState({ access_token: access, refresh_token: refresh ?? "" }); })
      .catch(async () => {
        if (refresh) {
          try {
            const r = await api.refresh(refresh);
            saveTokens(r);
            const u = await api.getMe();
            setUser(u);
            setTokensState({ access_token: r.access_token, refresh_token: r.refresh_token });
          } catch { /* stay logged out */ }
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const setTokens = useCallback((access: string, refresh: string) => {
    localStorage.setItem("access_token", access);
    localStorage.setItem("refresh_token", refresh);
    setTokensState({ access_token: access, refresh_token: refresh });
  }, []);

  const login = useCallback(async (username_or_email: string, password: string) => {
    const r = await api.login({ username_or_email, password });
    saveTokens(r);
    setTokensState({ access_token: r.access_token, refresh_token: r.refresh_token });
    const u = await api.getMe();
    setUser(u);
  }, []);

  const register = useCallback(async (data: { username: string; email: string; password: string; display_name?: string }) => {
    const r = await api.register(data);
    saveTokens(r);
    setTokensState({ access_token: r.access_token, refresh_token: r.refresh_token });
    const u = await api.getMe();
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setUser(null);
    setTokensState(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, tokens, isLoading, login, register, logout, setTokens }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
