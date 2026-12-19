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
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";

type TransitionPhase = "idle" | "entering" | "exiting";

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

const MIN_VISIBLE_MS = 460;
const EXIT_DURATION_MS = 360;
const MAX_WAIT_MS = 2800;

export function LoginTransitionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [payload, setPayload] = useState<LoginTransitionPayload>({});

  const startedAtRef = useRef<number>(0);
  const exitTimerRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const beginExit = useCallback(() => {
    setPhase((current) => {
      if (current !== "entering") return current;
      return "exiting";
    });
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
    }
    cleanupTimerRef.current = window.setTimeout(() => {
      setPhase("idle");
      cleanupTimerRef.current = null;
    }, EXIT_DURATION_MS);
  }, []);

  const cancelLoginTransition = useCallback(() => {
    clearTimers();
    setPhase("idle");
  }, [clearTimers]);

  const startLoginTransition = useCallback(
    (nextPayload: LoginTransitionPayload = {}) => {
      clearTimers();
      startedAtRef.current = performance.now();
      setPayload(nextPayload);
      setPhase("entering");

      // Safeguard: if client router ever stalls on /login, fall back to hard navigation
      safetyTimerRef.current = window.setTimeout(() => {
        if (window.location.pathname === "/login" && nextPayload.targetPath) {
          window.location.assign(nextPayload.targetPath);
          return;
        }
        beginExit();
      }, MAX_WAIT_MS);
    },
    [beginExit, clearTimers],
  );

  useEffect(() => {
    if (phase !== "entering") return;
    if (!pathname || pathname === "/login") return;

    const elapsed = performance.now() - startedAtRef.current;
    const remaining = Math.max(0, MIN_VISIBLE_MS - elapsed);

    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    exitTimerRef.current = window.setTimeout(() => {
      requestAnimationFrame(() => {
        beginExit();
      });
    }, remaining);
  }, [beginExit, pathname, phase]);

  useEffect(() => clearTimers, [clearTimers]);

  const value = useMemo<LoginTransitionContextValue>(
    () => ({ startLoginTransition, cancelLoginTransition }),
    [startLoginTransition, cancelLoginTransition],
  );

  const displayName = payload.userName?.trim();

  return (
    <LoginTransitionContext.Provider value={value}>
      {children}
      {phase !== "idle" ? (
        <div
          className="ds-login-curtain fixed inset-0 z-[9999] grid place-items-center overflow-hidden p-6 backdrop-blur-[22px] backdrop-saturate-[140%] will-change-[opacity,transform]"
          data-phase={phase}
          role="status"
          aria-live="polite"
          aria-label="Đang chuyển vào hệ thống KPI"
        >
          <div
            className="ds-login-curtain-glow pointer-events-none absolute h-[min(560px,88vw)] w-[min(560px,88vw)] rounded-full"
            aria-hidden="true"
          />
          <div className="ds-login-curtain-stage relative flex w-full max-w-[360px] flex-col items-center gap-[18px] text-center will-change-[opacity,transform]">
            <div className="ds-login-curtain-emblem relative grid h-[72px] w-[72px] place-items-center rounded-[20px] border border-[var(--ribbon-blue-border)] bg-[var(--shell-logo-bg)]">
              <Image
                src="/brand/deoca-icon.svg"
                alt=""
                width={38}
                height={38}
                priority
                aria-hidden="true"
              />
              <span
                className="ds-login-curtain-check absolute -right-1.5 -bottom-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border-[2.5px] border-[var(--color-background-body)] bg-[var(--ribbon-green-dot)] text-[var(--shell-on-wedge)]"
                aria-hidden="true"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
            </div>

            <div className="ds-login-curtain-copy flex flex-col items-center gap-1.5">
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

            <div
              className="ds-login-curtain-track h-[3.5px] w-[148px] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--color-border-emphasized)_55%,transparent)]"
              aria-hidden="true"
            >
              <span className="ds-login-curtain-bar block h-full w-full origin-left rounded-[inherit]" />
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
