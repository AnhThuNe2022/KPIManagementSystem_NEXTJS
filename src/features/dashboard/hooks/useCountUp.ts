"use client";

import { useEffect, useState } from "react";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Strong cubic ease-out matching the dashboard CSS motion curve. */
function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Drives a single smooth 0 -> 1 animation progress value using requestAnimationFrame.
 * Keeps number count-ups and chart drawing mathematically synchronized on the same clock.
 */
export function useAnimatedProgress(options: {
  active: boolean;
  durationMs: number;
  delayMs?: number;
  replayKey: string;
}): number {
  const { active, durationMs, delayMs = 0, replayKey } = options;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) {
      setProgress(0);
      return;
    }

    if (prefersReducedMotion() || durationMs <= 0) {
      setProgress(1);
      return;
    }

    setProgress(0);
    let rafId = 0;
    let startTime: number | null = null;
    const timeoutId = window.setTimeout(() => {
      const tick = (now: number) => {
        if (startTime === null) startTime = now;
        const elapsed = now - startTime;
        const linear = Math.min(1, elapsed / durationMs);
        setProgress(easeOutCubic(linear));
        if (linear < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, durationMs, delayMs, replayKey]);

  return progress;
}
