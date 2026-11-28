"use client";

import React, { useEffect, useId, useRef, useState } from "react";

export type MascotMood =
  | "idle"
  | "surprised"
  | "excited"
  | "happy"
  | "curious"
  | "determined"
  | "refresh";

export interface MyEvaluationMascotAvatarProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Interactive chubby fluffy Yeti KPI companion.
 * - Uses dwell-intent debouncing (140ms enter / 240ms relax) so sweeping the mouse
 *   quickly across the page never makes expressions flicker.
 * - Tracks pointer smoothly at 60fps via SVG refs (zero React re-renders per mousemove)
 *   with weighted plush 3D parallax (counter-moving ears, sliding face & bangs).
 */
export function MyEvaluationMascotAvatar({
  mood = "idle",
  size = 96,
  className = "",
}: MyEvaluationMascotAvatarProps) {
  const uid = useId();
  const clipId = `${uid}-clip`;
  const mouthClipId = `${uid}-mouth-clip`;

  const containerRef = useRef<HTMLButtonElement | null>(null);
  const bodyRef = useRef<SVGGElement | null>(null);
  const earsRef = useRef<SVGGElement | null>(null);
  const hairRef = useRef<SVGGElement | null>(null);
  const faceRef = useRef<SVGGElement | null>(null);
  const featuresRef = useRef<SVGGElement | null>(null);

  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const curRef = useRef({ nx: 0, ny: 0 });

  const [settledMood, setSettledMood] = useState<MascotMood>(mood);
  const [isBlinking, setIsBlinking] = useState(false);
  const [petted, setPetted] = useState(false);
  const petTimeoutRef = useRef<number | null>(null);

  // Dwell-intent debounce so fast cursor sweeps feel calm and intentional (no twitchy flicker)
  useEffect(() => {
    const delay = mood === "idle" ? 240 : 140;
    const timer = window.setTimeout(() => {
      setSettledMood(mood);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [mood]);

  const effectiveMood: MascotMood = petted ? "happy" : settledMood;

  // Natural random blinking every 3.4s - 5.6s
  useEffect(() => {
    let blinkTimer: number | null = null;
    let reopenTimer: number | null = null;

    const scheduleBlink = () => {
      const delay = 3400 + Math.random() * 2200;
      blinkTimer = window.setTimeout(() => {
        setIsBlinking(true);
        reopenTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 130);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (blinkTimer !== null) window.clearTimeout(blinkTimer);
      if (reopenTimer !== null) window.clearTimeout(reopenTimer);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (petTimeoutRef.current !== null) {
        window.clearTimeout(petTimeoutRef.current);
      }
    };
  }, []);

  // Weighted 60fps 3D Yeti head-turn parallax (smooth plush inertia, pauses when idle or tab hidden)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    let rafId = 0;
    let disposed = false;

    const applyTransforms = (nx: number, ny: number) => {
      if (bodyRef.current) {
        bodyRef.current.setAttribute(
          "transform",
          `translate(${(nx * 2.8).toFixed(2)}, ${(ny * 2.0).toFixed(2)}) rotate(${(nx * 2.0).toFixed(2)}, 100, 165)`,
        );
      }
      if (earsRef.current) {
        earsRef.current.setAttribute(
          "transform",
          `translate(${(-nx * 4.8).toFixed(2)}, ${(-ny * 2.8).toFixed(2)})`,
        );
      }
      if (hairRef.current) {
        hairRef.current.setAttribute(
          "transform",
          `translate(${(nx * 5.2).toFixed(2)}, ${(ny * 3.4).toFixed(2)})`,
        );
      }
      if (faceRef.current) {
        faceRef.current.setAttribute(
          "transform",
          `translate(${(nx * 7.2).toFixed(2)}, ${(ny * 5.2).toFixed(2)})`,
        );
      }
      if (featuresRef.current) {
        featuresRef.current.setAttribute(
          "transform",
          `translate(${(nx * 9.8).toFixed(2)}, ${(ny * 7.2).toFixed(2)})`,
        );
      }
    };

    const scheduleTick = () => {
      if (disposed || rafId !== 0 || document.hidden) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = () => {
      rafId = 0;
      if (disposed || document.hidden) return;

      let targetNx = 0;
      let targetNy = 0;

      const el = containerRef.current;
      if (el && pointerRef.current.active) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = pointerRef.current.x - cx;
          const dy = pointerRef.current.y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > 1) {
            const strength = Math.min(1, dist / 300);
            targetNx = (dx / dist) * strength;
            targetNy = (dy / dist) * strength;
          }
        }
      }

      const cur = curRef.current;
      const dx = targetNx - cur.nx;
      const dy = targetNy - cur.ny;

      if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
        cur.nx = targetNx;
        cur.ny = targetNy;
        applyTransforms(cur.nx, cur.ny);
        return;
      }

      // Calmer weighted lerp (0.095) gives plush, unhurried gaze tracking
      cur.nx += dx * 0.095;
      cur.ny += dy * 0.095;
      applyTransforms(cur.nx, cur.ny);
      scheduleTick();
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerRef.current.x = event.clientX;
      pointerRef.current.y = event.clientY;
      pointerRef.current.active = true;
      scheduleTick();
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
      scheduleTick();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        scheduleTick();
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const handlePet = () => {
    setPetted(true);
    if (petTimeoutRef.current !== null) {
      window.clearTimeout(petTimeoutRef.current);
    }
    petTimeoutRef.current = window.setTimeout(() => {
      setPetted(false);
    }, 950);
  };

  const isHappy = effectiveMood === "happy";
  const isSurprised = effectiveMood === "surprised";
  const isExcited = effectiveMood === "excited";
  const showBlink = isBlinking && !isHappy && !isSurprised && !isExcited;

  return (
    <button
      ref={containerRef}
      type="button"
      onClick={handlePet}
      aria-label="Linh vật Yeti hồ sơ KPI — chạm để tương tác"
      title="Chạm nhẹ để tương tác!"
      data-mood={effectiveMood}
      data-petted={petted ? "true" : undefined}
      style={{ width: size, height: size }}
      className={`ds-yeti-frame relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center overflow-hidden rounded-full p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="100" cy="100" r="98" />
          </clipPath>
          <clipPath id={mouthClipId}>
            <path d="M83 113 Q100 132 117 113 Q100 116.5 83 113 Z" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Bright sky-blue Yeti backdrop */}
          <circle cx="100" cy="100" r="100" className="ds-yeti-bg" />

          {/* Breathing / mood motion container */}
          <g className="ds-yeti-motion">
            {/* Cute chubby rounded side ears (counter-parallax for 3D turn) */}
            <g ref={earsRef}>
              <g className="ds-yeti-ear-left">
                <path
                  d="M42 89 C27 86 22 103 33 113 C38 117 46 116 49 111 Z"
                  className="ds-yeti-fur ds-yeti-ink"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M40 96 C33 96 32 104 39 108"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </g>
              <g className="ds-yeti-ear-right">
                <path
                  d="M158 89 C173 86 178 103 167 113 C162 117 154 116 151 111 Z"
                  className="ds-yeti-fur ds-yeti-ink"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M160 96 C167 96 168 104 161 108"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* Plump, chubby, no-neck fluffy Yeti silhouette */}
            <g ref={bodyRef}>
              <path
                d="M2 212
                   C4 174 12 146 37 139
                   C40 135 37 126 41 119
                   C36 111 36 100 41 91
                   C39 71 49 50 67 39
                   C70 33 78 29 85 33
                   C90 23 101 21 109 29
                   C117 24 126 28 130 37
                   C142 42 153 54 157 70
                   C161 78 162 87 159 95
                   C164 103 164 113 159 120
                   C163 127 160 135 163 139
                   C188 146 196 174 198 212 Z"
                className="ds-yeti-fur ds-yeti-ink"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* Wide chubby powder-blue belly patch */}
              <ellipse cx="100" cy="188" rx="60" ry="35" className="ds-yeti-skin" />

              {/* Plump wide powder-blue inner face */}
              <g ref={faceRef}>
                <path
                  d="M53 96
                     C53 72 74 61 100 61
                     C126 61 147 72 147 96
                     C147 122 127 136 100 136
                     C73 136 53 122 53 96 Z"
                  className="ds-yeti-skin"
                />
                {/* Soft fluffy chin tuft */}
                <path
                  d="M86 140 L93 147 L100 142 L107 148 L114 140"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Wide fluffy snowy forehead bangs */}
              <g ref={hairRef}>
                <path
                  d="M49 84
                     C53 60 73 49 100 49
                     C127 49 147 60 151 84
                     C141 76 132 80 125 71
                     C116 81 105 79 98 69
                     C90 80 79 80 72 72
                     C64 81 56 78 49 84 Z"
                  className="ds-yeti-fur"
                />
                <path
                  d="M53 79
                     C61 82 67 78 72 72
                     C79 80 90 80 98 70
                     C105 80 116 81 125 72
                     C131 79 139 77 147 80"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>

              {/* Expressive face features on the chubby round cheeks */}
              <g ref={featuresRef}>
                {/* Plump rosy blush cheeks */}
                <ellipse cx="68" cy="108" rx="9" ry="5.4" className="ds-yeti-blush" />
                <ellipse cx="132" cy="108" rx="9" ry="5.4" className="ds-yeti-blush" />

                {/* Reactive eyebrows */}
                {isSurprised ? (
                  <g className="ds-yeti-brows">
                    <path d="M75 83 Q83 77 91 82" className="ds-yeti-brow" />
                    <path d="M109 82 Q117 77 125 83" className="ds-yeti-brow" />
                  </g>
                ) : effectiveMood === "curious" ? (
                  <g className="ds-yeti-brows">
                    <path d="M76 83 Q83 78 91 82" className="ds-yeti-brow" />
                    <path d="M110 86 Q117 84 124 86" className="ds-yeti-brow" />
                  </g>
                ) : effectiveMood === "determined" ? (
                  <g className="ds-yeti-brows">
                    <path d="M75 84 L91 89" className="ds-yeti-brow" />
                    <path d="M125 84 L109 89" className="ds-yeti-brow" />
                  </g>
                ) : isExcited ? (
                  <g className="ds-yeti-brows">
                    <path d="M76 84 Q83 79 90 83" className="ds-yeti-brow" />
                    <path d="M110 83 Q117 79 124 84" className="ds-yeti-brow" />
                  </g>
                ) : null}

                {/* Eyes */}
                {isHappy ? (
                  <g>
                    <path d="M75 98 Q83 89 91 98" className="ds-yeti-eye-arc" />
                    <path d="M109 98 Q117 89 125 98" className="ds-yeti-eye-arc" />
                  </g>
                ) : showBlink ? (
                  <g>
                    <path d="M76 97 Q83 100 90 97" className="ds-yeti-eye-arc" />
                    <path d="M110 97 Q117 100 124 97" className="ds-yeti-eye-arc" />
                  </g>
                ) : (
                  <g>
                    <circle
                      cx="83"
                      cy="96"
                      r={isSurprised ? 6.3 : isExcited ? 6.6 : 5.3}
                      className="ds-yeti-dot"
                    />
                    <circle
                      cx="117"
                      cy="96"
                      r={isSurprised ? 6.3 : isExcited ? 6.6 : 5.3}
                      className="ds-yeti-dot"
                    />
                    <circle
                      cx={isSurprised || isExcited ? 81.1 : 81.5}
                      cy={isSurprised || isExcited ? 93.5 : 94.1}
                      r={isSurprised || isExcited ? 2.2 : 1.5}
                      className="ds-yeti-shine"
                    />
                    <circle
                      cx={isSurprised || isExcited ? 115.1 : 115.5}
                      cy={isSurprised || isExcited ? 93.5 : 94.1}
                      r={isSurprised || isExcited ? 2.2 : 1.5}
                      className="ds-yeti-shine"
                    />
                    {isExcited ? (
                      <>
                        <circle cx="85.6" cy="98.4" r="1.15" className="ds-yeti-shine" />
                        <circle cx="119.6" cy="98.4" r="1.15" className="ds-yeti-shine" />
                      </>
                    ) : null}
                  </g>
                )}

                {/* Rounded-triangle Yeti nose */}
                <path
                  d="M94.5 101.5 Q100 99.6 105.5 101.5 Q106.2 105.8 100 108.5 Q93.8 105.8 94.5 101.5 Z"
                  className="ds-yeti-dot"
                />

                {/* Expressive mouth */}
                {isSurprised ? (
                  <g>
                    <ellipse cx="100" cy="118.5" rx="7.6" ry="8.8" className="ds-yeti-mouth-fill" />
                    <ellipse cx="100" cy="123" rx="4.7" ry="3.2" className="ds-yeti-tongue" />
                  </g>
                ) : isExcited || isHappy ? (
                  <g>
                    <path
                      d="M83 113 Q100 132 117 113 Q100 116.5 83 113 Z"
                      className="ds-yeti-mouth-fill"
                    />
                    <g clipPath={`url(#${mouthClipId})`}>
                      <rect x="93.5" y="112" width="13" height="5.4" rx="2" className="ds-yeti-fur" />
                      <ellipse cx="100" cy="127" rx="9.5" ry="5.8" className="ds-yeti-tongue" />
                    </g>
                  </g>
                ) : effectiveMood === "curious" ? (
                  <ellipse cx="103" cy="117.5" rx="4.4" ry="4.8" className="ds-yeti-mouth-fill" />
                ) : effectiveMood === "determined" ? (
                  <path d="M89 117.5 Q100 114.2 111 117.5" className="ds-yeti-smile" />
                ) : effectiveMood === "refresh" ? (
                  <path
                    d="M87 116.5 Q93.5 121.5 100 116.5 Q106.5 111.5 113 116.5"
                    className="ds-yeti-smile"
                  />
                ) : (
                  <path d="M87 115 Q100 123.5 113 115" className="ds-yeti-smile" />
                )}
              </g>
            </g>

            {/* Plump chubby fluffy Yeti paws peeking up smoothly */}
            <g className="ds-yeti-paws">
              <g className="ds-yeti-paw-left">
                <path
                  d="M20 198 C17 168 32 154 48 156 C61 158 67 171 63 188 L59 206 Z"
                  className="ds-yeti-fur ds-yeti-ink"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M38 161 L37 171 M48 161 L47 171"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </g>
              <g className="ds-yeti-paw-right">
                <path
                  d="M180 198 C183 168 168 154 152 156 C139 158 133 171 137 188 L141 206 Z"
                  className="ds-yeti-fur ds-yeti-ink"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M162 161 L163 171 M152 161 L153 171"
                  fill="none"
                  className="ds-yeti-ink"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>

          {/* Subtle clean corner reaction accents */}
          {isSurprised ? (
            <g className="ds-mascot-pop">
              <rect x="160" y="34" width="6.5" height="20" rx="3.2" className="ds-yeti-accent-orange" />
              <circle cx="163.2" cy="61" r="3.6" className="ds-yeti-accent-orange" />
            </g>
          ) : null}

          {isExcited ? (
            <g className="ds-mascot-pop">
              <path
                d="M161 33 L163.8 41.5 L172.5 44 L163.8 46.5 L161 55 L158.2 46.5 L149.5 44 L158.2 41.5 Z"
                className="ds-yeti-accent-gold"
              />
              <path
                d="M39 40 L41 46 L47 48 L41 50 L39 56 L37 50 L31 48 L37 46 Z"
                className="ds-yeti-accent-gold"
              />
            </g>
          ) : null}

          {effectiveMood === "curious" ? (
            <g className="ds-mascot-pop">
              <path
                d="M156 41 C156 36.5 159.5 34 163.5 34 C167.5 34 170.5 36.5 170.5 40.2 C170.5 43.8 166.8 45 164.5 47.2 C163.4 48.2 163 49.4 163 51"
                fill="none"
                strokeWidth="3.8"
                strokeLinecap="round"
                className="ds-yeti-accent-navy-stroke"
              />
              <circle cx="163" cy="57.5" r="2.7" className="ds-yeti-accent-navy" />
            </g>
          ) : null}
        </g>

        {/* Clean crisp circular outer ring */}
        <circle cx="100" cy="100" r="97.5" fill="none" className="ds-yeti-ring" strokeWidth="3.2" />
      </svg>
    </button>
  );
}
