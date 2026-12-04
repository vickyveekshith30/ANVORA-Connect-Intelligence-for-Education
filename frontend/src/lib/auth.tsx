"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, clearAuthSession, getStoredToken, getStoredUser, saveAuthSession } from "./api";
import type { AuthUser, UserRole } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<AuthUser>;
  demoLogin: (role: UserRole, userId?: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<AuthUser>("/api/v1/auth/me");
      saveAuthSession(token, me);
      setUser(me);
    } catch {
      clearAuthSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser<AuthUser>();
    if (cached) {
      setUser(cached);
    }
    void refreshUser();
  }, [refreshUser]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: AuthUser }>("/api/v1/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    });
    saveAuthSession(res.access_token, res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const demoLogin = useCallback(async (role: UserRole, userId?: string) => {
    const res = await apiRequest<{ access_token: string; user: AuthUser }>("/api/v1/auth/demo-login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ role, user_id: userId }),
    });
    saveAuthSession(res.access_token, res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, loginWithEmail, demoLogin, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
