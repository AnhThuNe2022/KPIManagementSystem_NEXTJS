"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { clearEvaluationFormCache } from "@/features/evaluation/services/evaluationFormApi";
import { statusOptionsApi } from "@/features/evaluation/services/statusOptionsApi";
import { clearWorkspaceCache } from "@/features/workspace/workspaces";
import type { AuthUser } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  refresh: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SKIP_INITIAL_FETCH_PATHS = new Set(["/login", "/reset-password"]);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(() => !SKIP_INITIAL_FETCH_PATHS.has(pathname ?? ""));
  const versionRef = useRef(0);
  const abortCtrlRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);
  const userRef = useRef<AuthUser | null>(null);

  const refresh = useCallback(async (): Promise<AuthUser | null> => {
    abortCtrlRef.current?.abort();
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    const version = ++versionRef.current;
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
        signal: ctrl.signal,
      });
      if (version !== versionRef.current || ctrl.signal.aborted) return userRef.current;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          hasLoadedRef.current = true;
          clearWorkspaceCache();
          clearEvaluationFormCache();
          statusOptionsApi.clearCache();
          userRef.current = null;
          setUser(null);
          return null;
        }
        return userRef.current;
      }
      const data = (await response.json()) as { user?: AuthUser | null };
      const nextUser = data?.user ?? null;
      if (userRef.current && nextUser?.id !== userRef.current.id) {
        statusOptionsApi.clearCache();
      }
      hasLoadedRef.current = true;
      userRef.current = nextUser;
      setUser(nextUser);
      return nextUser;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return userRef.current;
      }
      return userRef.current;
    } finally {
      if (version === versionRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    abortCtrlRef.current?.abort();
    versionRef.current += 1;
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
    } finally {
      hasLoadedRef.current = false;
      clearWorkspaceCache();
      clearEvaluationFormCache();
      statusOptionsApi.clearCache();
      userRef.current = null;
      setUser(null);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (SKIP_INITIAL_FETCH_PATHS.has(pathname ?? "")) {
      setIsLoading(false);
      return;
    }
    if (!hasLoadedRef.current) {
      void refresh();
    }
  }, [pathname, refresh]);

  useEffect(() => () => abortCtrlRef.current?.abort(), []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, refresh, logout }),
    [user, isLoading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
