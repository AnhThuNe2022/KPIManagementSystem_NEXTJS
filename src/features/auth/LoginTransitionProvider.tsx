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
          className="ds-login-curtain"
          data-phase={phase}
          role="status"
          aria-live="polite"
          aria-label="Đang chuyển vào hệ thống KPI"
        >
          <div className="ds-login-curtain-glow" aria-hidden="true" />
          <div className="ds-login-curtain-stage">
            <div className="ds-login-curtain-emblem">
              <Image
                src="/brand/deoca-icon.svg"
                alt=""
                width={38}
                height={38}
                priority
                aria-hidden="true"
              />
              <span className="ds-login-curtain-check" aria-hidden="true">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
            </div>

            <div className="ds-login-curtain-copy">
              <p className="ds-login-curtain-eyebrow">Đèo Cả Group · KPI Workspace</p>
              <h2 className="ds-login-curtain-title">
                {payload.isReturnToPage ? "Đang quay lại trang làm việc" : "Chào mừng trở lại"}
              </h2>
              {displayName ? (
                <p className="ds-login-curtain-user">{displayName}</p>
              ) : null}
            </div>

            <div className="ds-login-curtain-track" aria-hidden="true">
              <span className="ds-login-curtain-bar" />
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
