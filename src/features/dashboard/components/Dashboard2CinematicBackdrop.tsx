"use client";

import React, { useEffect, useRef } from "react";

interface Dashboard2CinematicBackdropProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  animated?: boolean;
}

interface LightMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  warm: boolean;
}

interface RippleWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const MOTE_COUNT = 44;

export function Dashboard2CinematicBackdrop({
  stageRef,
  animated = true,
}: Dashboard2CinematicBackdropProps) {
  const photoLayerRef = useRef<HTMLDivElement | null>(null);
  const radarLayerRef = useRef<SVGSVGElement | null>(null);
  const flareLayerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const stageEl = stageRef.current;
    const canvas = canvasRef.current;
    if (!stageEl || !canvas) return;

    const resetStaticLayers = () => {
      if (photoLayerRef.current) {
        photoLayerRef.current.style.transform = "";
      }
      if (flareLayerRef.current) {
        flareLayerRef.current.style.transform = "";
        flareLayerRef.current.style.opacity = "";
      }
      if (radarLayerRef.current) {
        radarLayerRef.current.style.transform = "";
      }
      const clearCtx = canvas.getContext("2d");
      if (clearCtx) {
        clearCtx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animated || reducedMotion) {
      resetStaticLayers();
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let dpr = 1;

    // Normalized pointer [-1..1] + pixel pointer for interactive particles
    const pointer = {
      targetNx: 0,
      targetNy: 0,
      nx: 0,
      ny: 0,
      px: -9999,
      py: -9999,
      active: false,
    };

    const motes: LightMote[] = [];
    const ripples: RippleWave[] = [];

    const readThemePalette = () => {
      const cs = window.getComputedStyle(stageEl);
      const ember = cs.getPropertyValue("--d2-ember").trim() || "currentColor";
      const gold = cs.getPropertyValue("--d2-gold").trim() || ember;
      const accent = cs.getPropertyValue("--color-accent").trim() || ember;
      return { ember, gold, accent };
    };

    let palette = readThemePalette();

    const seedMotes = (w: number, h: number) => {
      motes.length = 0;
      for (let i = 0; i < MOTE_COUNT; i += 1) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.14 - Math.random() * 0.34,
          r: 1.1 + Math.random() * 2.1,
          alpha: 0.22 + Math.random() * 0.52,
          phase: Math.random() * Math.PI * 2,
          warm: Math.random() > 0.3,
        });
      }
    };

    const resize = () => {
      const rect = stageEl.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      palette = readThemePalette();
      if (motes.length === 0) seedMotes(width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);

    // Re-read palette when Light/Dark theme toggles on <html>
    const mo = new MutationObserver(() => {
      palette = readThemePalette();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    const onPointerMove = (e: PointerEvent) => {
      const rect = stageEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointer.px = x;
      pointer.py = y;
      pointer.targetNx = Math.max(-1, Math.min(1, (x / Math.max(1, rect.width)) * 2 - 1));
      pointer.targetNy = Math.max(-1, Math.min(1, (y / Math.max(1, rect.height)) * 2 - 1));
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.targetNx = 0;
      pointer.targetNy = 0;
      pointer.active = false;
      pointer.px = -9999;
      pointer.py = -9999;
    };

    const onPointerDown = (e: PointerEvent) => {
      // Emit subtle golden telemetry ripple when clicking open stage or cards
      const rect = stageEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ripples.push({
        x,
        y,
        radius: 10,
        maxRadius: 150,
        alpha: 0.48,
      });
      if (ripples.length > 5) ripples.shift();
    };

    stageEl.addEventListener("pointermove", onPointerMove, { passive: true });
    stageEl.addEventListener("pointerleave", onPointerLeave, { passive: true });
    stageEl.addEventListener("pointerdown", onPointerDown, { passive: true });

    let rafId = 0;
    let tick = 0;

    const frame = () => {
      tick += 0.016;

      // Smooth spring-damped cinema camera parallax
      pointer.nx += (pointer.targetNx - pointer.nx) * 0.065;
      pointer.ny += (pointer.targetNy - pointer.ny) * 0.065;

      // Layer 1: Background mountain bridge slow drift + subtle parallax
      if (photoLayerRef.current) {
        const bx = (-pointer.nx * 16).toFixed(2);
        const by = (-pointer.ny * 10).toFixed(2);
        photoLayerRef.current.style.transform = `translate3d(${bx}px, ${by}px, 0) scale(1.07)`;
      }

      // Layer 2: Volumetric cursor light flare
      if (flareLayerRef.current) {
        const fx = (pointer.nx * 110).toFixed(1);
        const fy = (pointer.ny * 70).toFixed(1);
        flareLayerRef.current.style.transform = `translate3d(calc(-50% + ${fx}px), calc(-50% + ${fy}px), 0)`;
        flareLayerRef.current.style.opacity = pointer.active ? "0.9" : "0.52";
      }

      // Layer 3: Foreground HUD radar rings (stronger inverse parallax for true 3D depth)
      if (radarLayerRef.current) {
        const rx = (pointer.nx * 22).toFixed(2);
        const ry = (pointer.ny * 14).toFixed(2);
        radarLayerRef.current.style.transform = `translate3d(calc(-50% + ${rx}px), calc(-50% + ${ry}px), 0)`;
      }

      // Layer 4: Interactive drifting golden embers + cursor swirl + click ripples
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        m.phase += 0.025;
        m.x += m.vx + Math.sin(m.phase) * 0.14;
        m.y += m.vy;

        // Cursor gentle swirl/repel interaction
        if (pointer.active) {
          const dx = m.x - pointer.px;
          const dy = m.y - pointer.py;
          const distSq = dx * dx + dy * dy;
          const interactR = 135;
          if (distSq < interactR * interactR && distSq > 4) {
            const dist = Math.sqrt(distSq);
            const push = ((interactR - dist) / interactR) * 0.42;
            m.x += (dx / dist) * push;
            m.y += (dy / dist) * push;

            // Delicate telemetry filament connecting cursor to closest bright motes
            if (dist < 92) {
              ctx.save();
              ctx.globalAlpha = ((92 - dist) / 92) * 0.24;
              ctx.strokeStyle = m.warm ? palette.gold : palette.accent;
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.moveTo(pointer.px, pointer.py);
              ctx.lineTo(m.x, m.y);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // Wrap around viewport smoothly
        if (m.y < -12) {
          m.y = height + 12;
          m.x = Math.random() * width;
        }
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(tick * 2.2 + m.phase);
        ctx.save();
        ctx.globalAlpha = m.alpha * twinkle;
        ctx.fillStyle = m.warm ? palette.gold : palette.accent;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Render interactive click ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.radius += 3.2;
        rp.alpha *= 0.945;
        if (rp.radius >= rp.maxRadius || rp.alpha < 0.015) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rp.alpha;
        ctx.strokeStyle = palette.gold;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      stageEl.removeEventListener("pointermove", onPointerMove);
      stageEl.removeEventListener("pointerleave", onPointerLeave);
      stageEl.removeEventListener("pointerdown", onPointerDown);
      resetStaticLayers();
    };
  }, [stageRef, animated]);

  return (
    <div
      className="ds-d2-backdrop"
      data-motion={animated ? "on" : "off"}
      aria-hidden="true"
    >
      {/* Parallax Cinematic Artwork (crossfades cleanly between Dark & Light bridge vistas) */}
      <div ref={photoLayerRef} className="ds-d2-cinema-photo">
        <div className="ds-d2-cinema-img ds-d2-cinema-img--dark" />
        <div className="ds-d2-cinema-img ds-d2-cinema-img--light" />
      </div>

      {/* Atmospheric contrast veil & subtle edge vignette for crisp glass legibility */}
      <div className="ds-d2-cinema-scrim" />

      {/* Interactive Volumetric Cursor Flare */}
      <div ref={flareLayerRef} className="ds-d2-cursor-flare" />

      {/* 60fps Interactive Light Motes + Telemetry Filaments + Click Ripples */}
      <canvas ref={canvasRef} className="ds-d2-particle-canvas" />

      {/* Foreground Inverse-Parallax Concentric HUD Radar */}
      <svg
        ref={radarLayerRef}
        viewBox="0 0 640 640"
        className="ds-d2-radar-svg"
        preserveAspectRatio="xMidYMid meet"
      >
        <circle cx="320" cy="300" r="145" className="ds-d2-radar-ring" />
        <circle cx="320" cy="300" r="215" className="ds-d2-radar-ring ds-d2-radar-ring--dash" />
        <circle cx="320" cy="300" r="285" className="ds-d2-radar-ring ds-d2-radar-ring--outer" />
        <line x1="20" y1="300" x2="155" y2="300" className="ds-d2-radar-axis" />
        <line x1="485" y1="300" x2="620" y2="300" className="ds-d2-radar-axis" />
      </svg>
    </div>
  );
}
