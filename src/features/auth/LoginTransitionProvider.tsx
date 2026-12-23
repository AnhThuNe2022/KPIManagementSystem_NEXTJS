"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { TunnelLoader } from "@/components/ds";

export interface LoginTransitionPayload {
  userName?: string;
  isReturnToPage?: boolean;
  targetPath?: string;
}

interface LoginTransitionContextValue {
  startLoginTransition: (payload?: LoginTransitionPayload) => void;
  cancelLoginTransition: () => void;
}

const LoginTransitionContext = createContext<LoginTransitionContextValue | null>(null);

const MAX_WAIT_MS = 2800;

export function LoginTransitionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [payload, setPayload] = useState<LoginTransitionPayload | null>(null);
  const [tripComplete, setTripComplete] = useState(false);
  const leaving = tripComplete && Boolean(pathname) && pathname !== "/login";
  const startLoginTransition = useCallback((nextPayload: LoginTransitionPayload = {}) => {
    setTripComplete(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setPayload(nextPayload);
  }, []);
  const cancelLoginTransition = useCallback(() => setPayload(null), []);

  useEffect(() => {
    if (!payload) return;
    // Chỉ điều hướng dự phòng khi router vẫn còn ở trang đăng nhập.
    const timer = window.setTimeout(() => {
      if (window.location.pathname === "/login" && payload.targetPath) {
        window.location.assign(payload.targetPath);
      } else {
        setPayload(null);
      }
    }, MAX_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [payload]);

  const value = useMemo<LoginTransitionContextValue>(
    () => ({ startLoginTransition, cancelLoginTransition }),
    [startLoginTransition, cancelLoginTransition],
  );

  const displayName = payload?.userName?.trim();

  return (
    <LoginTransitionContext.Provider value={value}>
      {children}
      {payload ? (
        <div
          className="ds-loading-feedback ds-login-curtain fixed inset-0 z-[9999] grid grid-cols-1 place-items-center overflow-x-hidden overflow-y-auto p-4 backdrop-blur-[22px] backdrop-saturate-[140%]"
          data-leaving={leaving}
          onAnimationEnd={(event) => {
            if (event.animationName === "dsTunnelDrive") setTripComplete(true);
            if (event.animationName === "dsLoginFadeOut") cancelLoginTransition();
          }}
          role="status"
          aria-live="polite"
          aria-label="Đang chuyển vào hệ thống KPI"
        >
          <div
            className="ds-login-curtain-glow pointer-events-none absolute size-[min(560px,88vw,96svh)] rounded-full"
            aria-hidden="true"
          />
          <div className="relative flex w-full max-w-[min(448px,125svh)] flex-col items-center gap-[18px] text-center">
            <TunnelLoader />

            <div className="flex max-w-full flex-col items-center gap-1.5">
              <p className="m-0 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-accent">
                Đèo Cả Group · KPI Workspace
              </p>
              <h2 className="m-0 font-[family-name:var(--font-family-heading,Manrope,system-ui,sans-serif)] text-[1.45rem] font-extrabold leading-[1.2] tracking-[-0.025em] text-[var(--shell-sidebar-strong)]">
                {payload.isReturnToPage ? "Đang quay lại trang làm việc" : "Chào mừng trở lại"}
              </h2>
              {displayName ? (
                <p className="mt-0.5 mb-0 max-w-full truncate rounded-full border border-[var(--vibrant-company-pill-border)] bg-[var(--vibrant-company-pill-bg)] px-3 py-[3px] text-[0.8rem] font-semibold text-[var(--shell-sidebar-ink)]">
                  {displayName}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </LoginTransitionContext.Provider>
  );
}

export function useLoginTransition(): LoginTransitionContextValue {
  const ctx = useContext(LoginTransitionContext);
  if (!ctx) {
    return {
      startLoginTransition: () => {},
      cancelLoginTransition: () => {},
    };
  }
  return ctx;
}
