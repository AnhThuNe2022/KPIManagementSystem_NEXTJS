"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  extractWorkspaces,
  filterMenusByWorkspace,
  readActiveWorkspaceId,
  readCachedMenus,
  writeActiveWorkspaceId,
  writeCachedMenus,
} from "@/features/workspace/workspaces";
import { MENUS_CHANGED_EVENT, subscribeAppEvent } from "@/lib/events/appEvents";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { flattenMenuTree, normalizeMenuHref, sortMenuTree } from "../menuTree";
import { menuApi } from "../services/menuApi";
import type { MenuDto } from "../types";

interface MenuContextValue {
  navigation: MenuDto[];
  allMenus: MenuDto[];
  activeWorkspaceId: number | null;
  activeWorkspaceName: string;
  switchWorkspace: (workspaceId: number) => void;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const [allMenus, setAllMenus] = useState<MenuDto[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const forceRefreshRef = useRef(false);

  const reload = useCallback(() => {
    forceRefreshRef.current = true;
    setRevision((v) => v + 1);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const userId = user?.id ?? "";
    if (!userId) {
      forceRefreshRef.current = false;
      setAllMenus([]);
      setActiveWorkspaceId(null);
      setError(null);
      setIsLoading(false);
      return;
    }
    const force = forceRefreshRef.current;

    if (!force) {
      const cached = readCachedMenus(userId);
      if (cached) {
        setAllMenus(cached);
        setError(null);
        setIsLoading(false);
        return;
      }
    }

    const ctrl = new AbortController();
    setIsLoading(true);
    setError(null);
    menuApi
      .my(ctrl.signal)
      .then((items) => {
        if (ctrl.signal.aborted) return;
        forceRefreshRef.current = false;
        const sorted = sortMenuTree(items);
        if (userId) writeCachedMenus(userId, sorted);
        setAllMenus(sorted);
      })
      .catch((cause) => {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          forceRefreshRef.current = false;
          setAllMenus([]);
          setError(getErrorMessage(cause, "Không thể tải danh mục menu."));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setIsLoading(false);
      });
    return () => ctrl.abort();
  }, [authLoading, user?.id, revision]);

  useEffect(() => subscribeAppEvent(MENUS_CHANGED_EVENT, reload), [reload]);

  const workspaces = useMemo(() => extractWorkspaces(allMenus), [allMenus]);

  useEffect(() => {
    if (!workspaces.length) return;
    const saved = readActiveWorkspaceId();
    const nextId = saved && workspaces.some((ws) => ws.id === saved) ? saved : workspaces[0].id;
    setActiveWorkspaceId(nextId);
    if (saved !== nextId) writeActiveWorkspaceId(nextId);
  }, [workspaces]);

  const resolvedWorkspaceId =
    activeWorkspaceId && workspaces.some((ws) => ws.id === activeWorkspaceId)
      ? activeWorkspaceId
      : (workspaces[0]?.id ?? null);

  const navigation = useMemo(
    () => filterMenusByWorkspace(allMenus, resolvedWorkspaceId),
    [allMenus, resolvedWorkspaceId],
  );
  const activeWorkspaceName =
    workspaces.find((ws) => ws.id === resolvedWorkspaceId)?.name ?? "";

  const switchWorkspace = useCallback(
    (workspaceId: number) => {
      const menus = filterMenusByWorkspace(allMenus, workspaceId);
      const firstPage = flattenMenuTree(menus).find(
        ({ hasChildren, item }) => !hasChildren && normalizeMenuHref(item.url) !== "#",
      );
      writeActiveWorkspaceId(workspaceId);
      setActiveWorkspaceId(workspaceId);
      const targetHref = normalizeMenuHref(firstPage?.item.url);
      if (targetHref !== "#") {
        router.replace(targetHref);
      }
    },
    [allMenus, router],
  );

  const value = useMemo<MenuContextValue>(
    () => ({
      navigation,
      allMenus,
      activeWorkspaceId: resolvedWorkspaceId,
      activeWorkspaceName,
      switchWorkspace,
      isLoading,
      error,
      reload,
    }),
    [
      navigation,
      allMenus,
      resolvedWorkspaceId,
      activeWorkspaceName,
      switchWorkspace,
      isLoading,
      error,
      reload,
    ],
  );

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMyMenus(): MenuContextValue {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error("useMyMenus must be used within MenuProvider");
  return ctx;
}
