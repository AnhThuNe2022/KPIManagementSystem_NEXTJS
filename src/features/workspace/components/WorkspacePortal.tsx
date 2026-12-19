"use client";

import Image from "next/image";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ArrowLeft, ArrowRight, LayoutGrid, Moon, Sun } from "lucide-react";
import { useColorMode } from "@/components/ds";
import { useMyMenus } from "@/features/menus/components/MenuAccessGuard";
import {
  resolveWorkspaceCards,
  WORKSPACES,
  type WorkspaceIconKey,
  type WorkspaceOption,
} from "../workspaces";
import { WorkspaceAmbientWidget } from "./WorkspaceAmbientWidgets";

const DRAG_ACTIVATION_PX = 6;
const SPRING_STIFFNESS = 185;
const SPRING_DAMPING = 25.5;
const TRACKPAD_PX_PER_CARD = 180;
const WHEEL_SNAP_DELAY_MS = 120;
const MAX_RELEASE_VEL = 14;

function wrapIndex(index: number, total: number) {
  return ((index % total) + total) % total;
}

function shortestOffset(index: number, active: number, total: number) {
  let diff = index - active;
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

function wrapContinuous(offset: number, total: number) {
  const half = total / 2;
  const value = (((offset + half) % total) + total) % total - half;
  return value === -half ? half : value;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function computeCardLayout(index: number, position: number, total: number, radiusX: number) {
  const angle = (wrapContinuous(index - position, total) / total) * Math.PI * 2;
  const sin = Math.sin(angle);
  const depth = (1 + Math.cos(angle)) / 2;
  const opacity = smoothstep(0.24, 0.6, depth) * (0.5 + 0.5 * depth * depth);
  const hidden = opacity < 0.005;

  return {
    transform: `translate3d(${(sin * radiusX).toFixed(2)}px, ${((1 - depth) * 28).toFixed(2)}px, ${(-(1 - depth) * 340).toFixed(2)}px) rotateY(${(-sin * 20).toFixed(2)}deg) scale(${(0.66 + depth * 0.34).toFixed(4)})`,
    opacity: hidden ? 0 : Number(opacity.toFixed(3)),
    zIndex: Math.round(10 + depth * 40),
    visibility: (hidden ? "hidden" : "visible") as "hidden" | "visible",
    pointerEvents: (opacity < 0.08 ? "none" : "auto") as "none" | "auto",
  };
}

const INITIAL_CARD_STYLES: readonly CSSProperties[] = WORKSPACES.map((_, i) =>
  computeCardLayout(i, 0, WORKSPACES.length, 340),
);

function WorkspaceEmblem({ kind }: { kind: WorkspaceIconKey }) {
  if (kind === "kpi") {
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect x="6" y="21" width="6" height="12" rx="2.5" fill="currentColor" opacity="0.32" />
        <rect x="17" y="14" width="6" height="19" rx="2.5" fill="currentColor" opacity="0.65" />
        <rect x="28" y="8" width="6" height="25" rx="2.5" fill="currentColor" />
        <path
          d="M8 15.5L17.5 10L24 12.5L32.5 5.5"
          stroke="var(--deoca-red)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "p2") {
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <path d="M20 7L33 14L20 21L7 14L20 7Z" fill="currentColor" opacity="0.9" />
        <path
          d="M7 20.5L20 27.5L33 20.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.58"
        />
        <path
          d="M7 26.5L20 33.5L33 26.5"
          stroke="var(--deoca-red)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "upcoming-2") {
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="12" stroke="currentColor" strokeWidth="2.2" opacity="0.45" />
        <circle cx="20" cy="20" r="5" stroke="currentColor" strokeWidth="2.2" />
        <path
          d="M20 5.5V10.5M20 29.5V34.5M5.5 20H10.5M29.5 20H34.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.72"
        />
      </svg>
    );
  }
  if (kind === "upcoming-3") {
    return (
      <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <rect
          x="7"
          y="9"
          width="26"
          height="16"
          rx="4"
          stroke="currentColor"
          strokeWidth="2.2"
          opacity="0.58"
        />
        <path
          d="M12 29.5H28M15 17H25"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.82"
        />
        <circle cx="20" cy="17" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect
        x="7"
        y="7"
        width="11"
        height="11"
        rx="3"
        stroke="currentColor"
        strokeWidth="2.2"
        opacity="0.55"
      />
      <rect
        x="22"
        y="7"
        width="11"
        height="11"
        rx="3"
        stroke="currentColor"
        strokeWidth="2.2"
        opacity="0.55"
      />
      <rect
        x="7"
        y="22"
        width="11"
        height="11"
        rx="3"
        stroke="currentColor"
        strokeWidth="2.2"
        opacity="0.55"
      />
      <path
        d="M27.5 23.5V31.5M23.5 27.5H31.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WorkspaceSwitcherButton() {
  const { activeWorkspaceName } = useMyMenus();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="dcg-header-workspaceBtn"
        aria-label="Mở trang chuyển đổi Workspace"
        title="Chuyển đổi Workspace"
        onClick={() => setOpen(true)}
      >
        <LayoutGrid className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>{activeWorkspaceName || "Workspace"}</span>
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(<WorkspacePortal onClose={() => setOpen(false)} />, document.body)
        : null}
    </>
  );
}

function WorkspacePortal({ onClose }: { onClose: () => void }) {
  const { resolvedMode, toggleMode } = useColorMode();
  const { allMenus, activeWorkspaceId, switchWorkspace } = useMyMenus();
  const workspaces = useMemo(
    () => resolveWorkspaceCards(allMenus, activeWorkspaceId),
    [allMenus, activeWorkspaceId],
  );
  const total = workspaces.length;
  const initialIndex = useMemo(() => {
    const idx = workspaces.findIndex((ws) => ws.workspaceId === activeWorkspaceId);
    return idx >= 0 ? idx : 0;
  }, [activeWorkspaceId, workspaces]);
  const initialCardStyles = useMemo<readonly CSSProperties[]>(
    () =>
      total === INITIAL_CARD_STYLES.length && initialIndex === 0
        ? INITIAL_CARD_STYLES
        : Array.from({ length: total }, (_, idx) =>
            computeCardLayout(idx, initialIndex, total, 340),
          ),
    [initialIndex, total],
  );

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const radiusXRef = useRef(340);
  const activeIndexRef = useRef(initialIndex);
  const suppressClickRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const finePointerRef = useRef(false);
  const glareCardIdxRef = useRef(-1);

  const physicsRef = useRef({
    pos: initialIndex,
    vel: 0,
    target: initialIndex,
    dragging: false,
    lastTime: 0,
    rafId: 0,
    wheelSnapTimer: 0,
  });

  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startPos: number;
    captured: boolean;
    samples: Array<{ x: number; t: number }>;
  }>({ pointerId: null, startX: 0, startPos: 0, captured: false, samples: [] });

  const clearCardGlare = useCallback((idx: number) => {
    if (idx >= 0) cardRefs.current[idx]?.style.setProperty("--glare-opacity", "0");
  }, []);

  const applyFrame = useCallback(
    (pos: number) => {
      const radiusX = radiusXRef.current;
      for (let i = 0; i < total; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const layout = computeCardLayout(i, pos, total, radiusX);
        el.style.transform = layout.transform;
        el.style.opacity = String(layout.opacity);
        el.style.zIndex = String(layout.zIndex);
        el.style.visibility = layout.visibility;
        el.style.pointerEvents = layout.pointerEvents;
      }

      const nearest = wrapIndex(Math.round(pos), total);
      if (nearest !== activeIndexRef.current) {
        if (glareCardIdxRef.current === activeIndexRef.current) {
          clearCardGlare(activeIndexRef.current);
          glareCardIdxRef.current = -1;
        }
        activeIndexRef.current = nearest;
        setActiveIndex(nearest);
      }
    },
    [clearCardGlare, total],
  );

  const startLoop = useCallback(() => {
    const p = physicsRef.current;
    if (reducedMotionRef.current && !p.dragging) {
      p.pos = p.target;
      p.vel = 0;
      applyFrame(p.pos);
      return;
    }
    if (p.rafId) return;
    p.lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - p.lastTime) / 1000));
      p.lastTime = now;

      if (!p.dragging) {
        p.vel += ((p.target - p.pos) * SPRING_STIFFNESS - p.vel * SPRING_DAMPING) * dt;
        p.pos += p.vel * dt;
        applyFrame(p.pos);

        if (!p.wheelSnapTimer && Math.abs(p.target - p.pos) < 0.0008 && Math.abs(p.vel) < 0.004) {
          p.pos = p.target;
          p.vel = 0;
          applyFrame(p.pos);
          p.rafId = 0;
          return;
        }
      } else {
        applyFrame(p.pos);
      }
      p.rafId = window.requestAnimationFrame(tick);
    };

    p.rafId = window.requestAnimationFrame(tick);
  }, [applyFrame]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
    reducedMotionRef.current = reducedMedia.matches;
    finePointerRef.current = pointerMedia.matches;
    const onReduced = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    const onPointer = (e: MediaQueryListEvent) => {
      finePointerRef.current = e.matches;
    };
    reducedMedia.addEventListener("change", onReduced);
    pointerMedia.addEventListener("change", onPointer);
    return () => {
      document.body.style.overflow = prevOverflow;
      reducedMedia.removeEventListener("change", onReduced);
      pointerMedia.removeEventListener("change", onPointer);
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const physics = physicsRef.current;
    const update = () => {
      radiusXRef.current = Math.min(350, Math.max(175, (el.clientWidth || 960) * 0.36));
      applyFrame(physics.pos);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (physics.rafId) window.cancelAnimationFrame(physics.rafId);
      if (physics.wheelSnapTimer) window.clearTimeout(physics.wheelSnapTimer);
    };
  }, [applyFrame]);

  const goTo = useCallback(
    (next: number) => {
      const p = physicsRef.current;
      if (p.wheelSnapTimer) {
        window.clearTimeout(p.wheelSnapTimer);
        p.wheelSnapTimer = 0;
      }
      const base = Math.round(p.target);
      p.target = base + shortestOffset(wrapIndex(next, total), wrapIndex(base, total), total);
      startLoop();
    },
    [startLoop, total],
  );

  const step = useCallback(
    (delta: number) => {
      const p = physicsRef.current;
      if (p.wheelSnapTimer) {
        window.clearTimeout(p.wheelSnapTimer);
        p.wheelSnapTimer = 0;
      }
      p.target = Math.round(p.target) + delta;
      startLoop();
    },
    [startLoop],
  );

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, step]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: globalThis.WheelEvent) => {
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (Math.abs(raw) < 1) return;
      event.preventDefault();

      const deltaPx = event.deltaMode === 1 ? raw * 36 : event.deltaMode === 2 ? raw * 320 : raw;
      const p = physicsRef.current;
      const isNotch =
        event.deltaMode !== 0 ||
        (event.deltaX === 0 && Math.abs(deltaPx) >= 80 && Number.isInteger(deltaPx));

      if (isNotch) {
        if (p.wheelSnapTimer) {
          window.clearTimeout(p.wheelSnapTimer);
          p.wheelSnapTimer = 0;
        }
        p.target = Math.round(p.target) + Math.sign(deltaPx);
      } else {
        p.target += deltaPx / TRACKPAD_PX_PER_CARD;
        if (p.wheelSnapTimer) window.clearTimeout(p.wheelSnapTimer);
        p.wheelSnapTimer = window.setTimeout(() => {
          p.wheelSnapTimer = 0;
          p.target = Math.round(p.target);
          startLoop();
        }, WHEEL_SNAP_DELAY_MS);
      }
      startLoop();
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [startLoop]);

  function handleCardPointerMove(event: PointerEvent<HTMLElement>, index: number) {
    if (
      event.pointerType !== "mouse" ||
      reducedMotionRef.current ||
      !finePointerRef.current ||
      physicsRef.current.dragging ||
      index !== activeIndexRef.current
    ) {
      return;
    }
    const card = cardRefs.current[index];
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (glareCardIdxRef.current >= 0 && glareCardIdxRef.current !== index) {
      clearCardGlare(glareCardIdxRef.current);
    }
    glareCardIdxRef.current = index;
    card.style.setProperty(
      "--glare-x",
      `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`,
    );
    card.style.setProperty(
      "--glare-y",
      `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`,
    );
    card.style.setProperty("--glare-opacity", "1");
  }

  function handleCardPointerLeave(index: number) {
    if (glareCardIdxRef.current !== index) return;
    clearCardGlare(index);
    glareCardIdxRef.current = -1;
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (
      (event.button !== 0 && event.pointerType === "mouse") ||
      (event.target as HTMLElement).closest("button, a")
    ) {
      return;
    }
    const p = physicsRef.current;
    if (p.wheelSnapTimer) {
      window.clearTimeout(p.wheelSnapTimer);
      p.wheelSnapTimer = 0;
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPos: p.pos,
      captured: false,
      samples: [{ x: event.clientX, t: performance.now() }],
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const now = performance.now();

    if (!drag.captured) {
      if (Math.abs(dx) < DRAG_ACTIVATION_PX) return;
      drag.captured = true;
      drag.startX = event.clientX;
      drag.startPos = physicsRef.current.pos;
      drag.samples = [{ x: event.clientX, t: now }];
      suppressClickRef.current = true;
      physicsRef.current.dragging = true;
      physicsRef.current.vel = 0;
      if (glareCardIdxRef.current >= 0) {
        clearCardGlare(glareCardIdxRef.current);
        glareCardIdxRef.current = -1;
      }
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    drag.samples.push({ x: event.clientX, t: now });
    while (drag.samples.length > 2 && drag.samples[0].t < now - 90) drag.samples.shift();

    const nextPos = drag.startPos - dx / Math.max(240, radiusXRef.current * 0.92);
    physicsRef.current.pos = nextPos;
    physicsRef.current.target = nextPos;
    applyFrame(nextPos);
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;
    const p = physicsRef.current;

    if (drag.captured) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      const pxPerCard = Math.max(240, radiusXRef.current * 0.92);
      let velCards = 0;
      if (drag.samples.length >= 2) {
        const first = drag.samples[0];
        const last = drag.samples[drag.samples.length - 1];
        const velPx = (last.x - first.x) / Math.max(0.012, (last.t - first.t) / 1000);
        velCards = Math.max(-MAX_RELEASE_VEL, Math.min(MAX_RELEASE_VEL, -velPx / pxPerCard));
      }

      p.dragging = false;
      p.vel = velCards;
      const baseSlot = Math.round(drag.startPos);
      let nextTarget = Math.round(p.pos + velCards * 0.19);
      if (nextTarget === baseSlot && Math.abs(velCards) > 1.1) {
        nextTarget = baseSlot + (velCards > 0 ? 1 : -1);
      }
      p.target = nextTarget;
      startLoop();
      requestAnimationFrame(() => {
        suppressClickRef.current = false;
      });
    }

    dragRef.current = { pointerId: null, startX: 0, startPos: 0, captured: false, samples: [] };
    setDragging(false);
  }

  function selectWorkspace(workspace: WorkspaceOption) {
    if (!workspace.available || !workspace.workspaceId) return;
    switchWorkspace(workspace.workspaceId);
    onClose();
  }

  function handleCardKeyDown(event: KeyboardEvent<HTMLElement>, index: number, isCenter: boolean) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (isCenter) selectWorkspace(workspaces[index]);
    else goTo(index);
  }

  const activeWorkspace = workspaces[activeIndex] ?? workspaces[0];
  const activeAura = activeWorkspace.available ? activeWorkspace.icon : "upcoming";

  return (
    <div
      className="ds-wp-root fixed inset-0 z-[100] flex min-h-[100svh] flex-col overflow-hidden bg-[var(--wp-canvas-bg)] font-[var(--font-family-body)] text-[var(--wp-fg)]"
      data-workspace={activeAura}
      role="dialog"
      aria-modal="true"
      aria-label="Chuyển đổi không gian làm việc"
    >
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-[var(--wp-pearl-bg)]" />
        <div className="ds-wp-horizon absolute inset-x-0 bottom-0 h-[clamp(240px,44vh,430px)]">
          <Image
            src="/images/deoca-coast.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="ds-wp-horizonImg object-cover object-[center_62%]"
          />
        </div>
        <div
          className="ds-wp-aura absolute -inset-[12%] opacity-0 will-change-[opacity] data-[active=true]:opacity-100"
          data-kind="kpi"
          data-active={activeAura === "kpi" ? "true" : undefined}
        />
        <div
          className="ds-wp-aura absolute -inset-[12%] opacity-0 will-change-[opacity] data-[active=true]:opacity-100"
          data-kind="p2"
          data-active={activeAura === "p2" ? "true" : undefined}
        />
        <div
          className="ds-wp-aura absolute -inset-[12%] opacity-0 will-change-[opacity] data-[active=true]:opacity-100"
          data-kind="upcoming"
          data-active={activeAura === "upcoming" ? "true" : undefined}
        />
        <div className="ds-wp-bokeh pointer-events-none absolute inset-0">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      <header className="relative z-[2] flex items-center justify-between gap-4 px-[clamp(16px,4vw,40px)] pb-3 pt-[calc(18px+env(safe-area-inset-top,0px))] [@media(max-height:760px)]:pb-1.5 [@media(max-height:760px)]:pt-[calc(12px+env(safe-area-inset-top,0px))]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="ds-wp-brandLogo grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--wp-brand-logo-bg)]">
            {/* Official Deoca logo — colors strictly unaltered */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/deoca-icon.svg" alt="" width={34} height={34} className="h-[30px] w-[30px] object-contain" />
          </span>
          <div className="flex min-w-0 flex-col gap-px">
            <strong className="text-[14px] font-[750] tracking-[0.08em] text-[var(--wp-brand-title-fg)]">ĐÈO CẢ GROUP</strong>
            <span className="text-[12.5px] text-[var(--wp-fg-meta)] max-[601px]:hidden">Cổng không gian làm việc</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="ds-wp-backBtn inline-flex h-10 cursor-pointer select-none items-center gap-[7px] rounded-[11px] border-0 bg-[var(--wp-btn-glass)] px-3.5 text-[var(--font-size-sm)] font-semibold text-[var(--wp-fg)] max-[601px]:w-10 max-[601px]:justify-center max-[601px]:px-0"
            onClick={onClose}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="max-[601px]:hidden">Quay lại trang hiện tại</span>
          </button>
          <button
            type="button"
            className="ds-wp-themeBtn grid h-10 w-10 cursor-pointer select-none place-items-center rounded-[11px] border-0 bg-[var(--wp-btn-glass)] text-[var(--wp-fg)]"
            onClick={toggleMode}
            aria-label={
              resolvedMode === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"
            }
            title={resolvedMode === "dark" ? "Giao diện sáng" : "Giao diện tối"}
          >
            {resolvedMode === "dark" ? (
              <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="relative z-[3] flex min-h-0 flex-1 flex-col items-center justify-center px-4 py-3">
        <div className="mb-6 max-w-[540px] text-center max-[601px]:mb-4 [@media(min-width:601px)_and_(max-height:760px)]:mb-3">
          <h1 className="m-0 text-balance text-[clamp(26px,3.2vw,38px)] font-[780] leading-[1.2] tracking-[-0.03em] text-[var(--wp-fg)]">
            Chọn không gian làm việc
          </h1>
          <p className="m-0 mt-2.5 text-[14.5px] leading-[1.55] text-[var(--wp-fg-meta)] [@media(max-height:760px)]:mt-1.5">
            Kéo hoặc cuộn để xoay vòng mượt mà và chọn phân hệ cần thao tác.
          </p>
        </div>

        <div
          ref={stageRef}
          className="ds-wp-stage relative flex h-[360px] w-[min(100%,1040px)] cursor-grab select-none items-center justify-center touch-pan-y data-[dragging=true]:cursor-grabbing max-[601px]:h-[340px] [@media(min-width:601px)_and_(max-height:760px)]:h-[312px]"
          data-dragging={dragging ? "true" : undefined}
          role="region"
          aria-roledescription="carousel"
          aria-label="Danh sách Workspace"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          {workspaces.map((workspace, index) => {
            const isCenter = index === activeIndex;
            return (
              <article
                key={workspace.id}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                className="ds-wp-card absolute flex min-h-[312px] w-[min(332px,calc(100vw-56px))] origin-center flex-col justify-between gap-5 overflow-hidden rounded-[22px] bg-[var(--wp-card-bg)] p-6 text-[var(--wp-fg)] backface-hidden will-change-[transform,opacity] max-[601px]:min-h-[292px] max-[601px]:p-5 [@media(min-width:601px)_and_(max-height:760px)]:min-h-[280px] [@media(max-height:760px)]:gap-3.5 [@media(max-height:760px)]:p-5"
                data-active={isCenter ? "true" : undefined}
                data-available={workspace.available ? "true" : "false"}
                style={initialCardStyles[index]}
                tabIndex={isCenter ? 0 : -1}
                aria-current={isCenter ? "true" : undefined}
                onPointerMove={(e) => handleCardPointerMove(e, index)}
                onPointerLeave={() => handleCardPointerLeave(index)}
                onKeyDown={(e) => handleCardKeyDown(e, index, isCenter)}
                onClick={() => {
                  if (!suppressClickRef.current && !isCenter) goTo(index);
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="ds-wp-emblem grid h-[60px] w-[60px] place-items-center rounded-2xl bg-[var(--color-background-blue)] text-[var(--color-text-accent)] data-[kind=p2]:bg-[var(--wp-p2-bg)] data-[kind=p2]:text-[var(--wp-p2-fg)] [&_svg]:h-[34px] [&_svg]:w-[34px]"
                    data-kind={workspace.icon}
                  >
                    <WorkspaceEmblem kind={workspace.icon} />
                  </span>
                  <span
                    className="inline-flex items-center rounded-lg bg-[var(--color-background-blue)] px-2.5 py-1 text-xs font-[650] text-[var(--color-text-accent)] data-[available=false]:bg-[var(--color-background-muted)] data-[available=false]:text-[var(--wp-fg-meta)]"
                    data-available={workspace.available ? "true" : "false"}
                  >
                    {workspace.statusLabel}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <h2 className="m-0 text-[22px] font-[750] leading-[1.25] tracking-[-0.025em]">
                    {workspace.name}
                  </h2>
                  <p className="m-0 text-[13.5px] leading-[1.58] text-[var(--wp-fg-meta)]">
                    {workspace.description}
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    className="ds-wp-enterBtn inline-flex min-h-11 w-full cursor-pointer select-none items-center justify-center gap-2 rounded-[11px] border-0 bg-[var(--wp-enter-bg)] px-4 text-[var(--font-size-sm)] font-[650] text-[var(--color-on-accent)] disabled:cursor-not-allowed disabled:bg-[var(--color-background-muted)] disabled:text-[var(--wp-fg-meta)]"
                    disabled={!workspace.available}
                    tabIndex={isCenter ? 0 : -1}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      selectWorkspace(workspace);
                    }}
                  >
                    <span>{workspace.available ? "Mở không gian" : workspace.statusLabel}</span>
                    {workspace.available ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <footer className="pointer-events-none relative z-[4] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-5 px-[clamp(16px,4vw,40px)] pb-[calc(22px+env(safe-area-inset-bottom,0px))] pt-2 max-[1041px]:grid-cols-1 max-[1041px]:justify-items-center [@media(max-height:760px)]:pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
        <div className="pointer-events-none flex min-w-0 justify-start max-[1041px]:hidden">
          <WorkspaceAmbientWidget />
        </div>

        <nav
          className="ds-wp-dock pointer-events-auto inline-flex items-center gap-2.5 rounded-[20px] bg-[var(--wp-glass)] px-3 pb-[7px] pt-[9px]"
          role="tablist"
          aria-label="Chọn nhanh Workspace"
        >
          {workspaces.map((workspace, index) => {
            const active = index === activeIndex;
            return (
              <div key={workspace.id} className="ds-wp-dockItem relative flex flex-col items-center gap-[5px]">
                <span
                  className="ds-wp-dockTooltip pointer-events-none absolute bottom-[calc(100%+14px)] left-1/2 whitespace-nowrap rounded-[9px] bg-[var(--wp-dock-tooltip-bg)] px-[11px] py-1.5 text-[12.5px] font-semibold leading-[1.25] text-[var(--wp-dock-tooltip-fg)] opacity-0"
                  aria-hidden="true"
                >
                  {workspace.name}
                </span>
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={workspace.name}
                  className="ds-wp-dockBtn grid h-12 w-12 cursor-pointer select-none place-items-center rounded-[13px] border-0 bg-[var(--wp-dock-btn-bg)] p-0 text-[var(--wp-dock-btn-fg)] data-[kind=p2]:text-[var(--wp-p2-fg)] data-[active=true]:opacity-100 max-[601px]:h-[46px] max-[601px]:w-[46px] [&_svg]:h-[26px] [&_svg]:w-[26px]"
                  data-active={active ? "true" : undefined}
                  data-kind={workspace.icon}
                  data-available={workspace.available ? "true" : "false"}
                  onClick={() => (active ? selectWorkspace(workspace) : goTo(index))}
                >
                  <WorkspaceEmblem kind={workspace.icon} />
                </button>
                <span
                  className="ds-wp-dockDot h-[5px] w-[5px] scale-50 rounded-full bg-[var(--wp-dock-dot)] opacity-0 data-[active=true]:scale-100 data-[active=true]:opacity-95"
                  data-active={active ? "true" : undefined}
                  aria-hidden="true"
                />
              </div>
            );
          })}
        </nav>

        <div className="pointer-events-none min-w-0 max-[1041px]:hidden" aria-hidden="true" />
      </footer>
    </div>
  );
}
