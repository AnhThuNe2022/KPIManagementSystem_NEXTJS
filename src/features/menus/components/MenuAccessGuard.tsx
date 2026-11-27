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
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert, WifiOff } from "lucide-react";
import { AppButton, AppEmptyState, LoadingOverlay } from "@/components/ds";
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
import { collectAllowedRouteKeys, isOpenRoute, isPathnameAllowed, sortMenuTree } from "../menuTree";
import { menuApi } from "../services/menuApi";
import type { MenuDto } from "../types";

interface MenuContextValue {
  navigation: MenuDto[];
  allMenus: MenuDto[];
  activeWorkspaceId: number | null;
  activeWorkspaceName: string;
  switchWorkspace: (workspaceId: number) => void;
  allowedKeys: Set<string>;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({ children }: { children: React.ReactNode }) {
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
    const force = forceRefreshRef.current;

    if (!force && userId) {
      const cached = readCachedMenus(userId);
      if (cached) {
        setAllMenus(cached);
        setError(null);
        setIsLoading(false);
        return;
      }
    }

    forceRefreshRef.current = false;
    const ctrl = new AbortController();
    setIsLoading(true);
    setError(null);
    menuApi
      .my(ctrl.signal)
      .then((items) => {
        if (ctrl.signal.aborted) return;
        const sorted = sortMenuTree(items);
        if (userId) writeCachedMenus(userId, sorted);
        setAllMenus(sorted);
      })
      .catch((cause) => {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          setAllMenus([]);
          setError(getErrorMessage(cause, "Không thể tải danh mục phân quyền."));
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

  // Switch workspace in localStorage + sidebar state while keeping the current page open.
  const switchWorkspace = useCallback((workspaceId: number) => {
    writeActiveWorkspaceId(workspaceId);
    setActiveWorkspaceId(workspaceId);
  }, []);

  const allowedKeys = useMemo(() => collectAllowedRouteKeys(allMenus), [allMenus]);
  const value = useMemo<MenuContextValue>(
    () => ({
      navigation,
      allMenus,
      activeWorkspaceId: resolvedWorkspaceId,
      activeWorkspaceName,
      switchWorkspace,
      allowedKeys,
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
      allowedKeys,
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

export function MenuRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { logout } = useAuth();
  const { allowedKeys, isLoading, error, reload } = useMyMenus();

  if (isOpenRoute(pathname)) {
    return <>{children}</>;
  }

  if (isLoading) {
    return <LoadingOverlay label="Đang kiểm tra quyền truy cập..." />;
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <AppEmptyState
          title="Lỗi tải phân quyền"
          description={error}
          icon={<WifiOff className="h-8 w-8 text-error" />}
          actions={
            <div className="flex flex-wrap justify-center gap-2">
              <AppButton label="Thử lại" variant="primary" onClick={reload} />
              <AppButton label="Về Tổng quan" variant="secondary" href="/dashboard" />
              <AppButton
                label="Đăng xuất"
                variant="ghost"
                onClick={async () => {
                  await logout();
                  router.replace("/login");
                  router.refresh();
                }}
              />
            </div>
          }
        />
      </div>
    );
  }

  if (!isPathnameAllowed(pathname, allowedKeys)) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <AppEmptyState
          title="403 · Không có quyền truy cập"
          description="Tài khoản của bạn hiện chưa được cấp quyền truy cập màn hình này. Vui lòng liên hệ quản trị viên hệ thống."
          icon={<ShieldAlert className="h-8 w-8 text-error" />}
          actions={
            <div className="flex flex-wrap justify-center gap-2">
              <AppButton label="Về Tổng quan" variant="primary" href="/dashboard" />
              <AppButton label="Quay lại" variant="secondary" onClick={() => router.back()} />
            </div>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
