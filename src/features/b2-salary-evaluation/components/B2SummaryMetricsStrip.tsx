"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Star, Wallet } from "lucide-react";
import { useColorMode } from "@/components/ds";
import { formatVnd } from "../utils/b2Formatters";

const intFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const scoreOneDecimalFormat = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const EASE_OUT_UI = "cubic-bezier(0.23, 1, 0.32, 1)";
const MATRIX_ROWS = 14;
const Y_AXIS_TICKS = [100, 75, 50, 25, 0] as const;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Nội suy số mượt (cubic ease-out) mỗi khi dữ liệu tải lần đầu hoặc đổi trang/bộ lọc.
 * Tự bỏ qua animation khi người dùng bật prefers-reduced-motion.
 */
function useAnimatedNumber(target: number, durationMs = 460): number {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    if (!Number.isFinite(target)) {
      currentRef.current = 0;
      setDisplay(0);
      return;
    }
    if (prefersReducedMotion()) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    const from = currentRef.current;
    if (Math.abs(target - from) < 0.001) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - (1 - t) ** 3;
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        frameId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [durationMs, target]);

  return display;
}

/** Nội suy cosine mượt giữa 12 giá trị phần trăm thực tế của từng tháng T1..T12 */
function sampleMonthCurve(pcts: number[], u: number): number {
  if (pcts.length === 0) return 0;
  const maxIdx = pcts.length - 1;
  const pos = Math.max(0, Math.min(maxIdx, u * (pcts.length - 1)));
  const left = Math.floor(pos);
  const right = Math.min(maxIdx, left + 1);
  const frac = pos - left;
  const smooth = (1 - Math.cos(frac * Math.PI)) * 0.5;
  return pcts[left] * (1 - smooth) + pcts[right] * smooth;
}

function drawRoundedSquare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, size, size, radius);
  } else {
    ctx.rect(x, y, size, size);
  }
  ctx.fill();
}

export interface B2MonthlyProgressPoint {
  month: number;
  scored: number;
  total: number;
  pct: number;
}

export interface B2SummaryMetricsData {
  total: number;
  pageCount: number;
  scoredRows: number;
  unscoredRows: number;
  avgScore: number | null;
  proposedSum: number;
  monthlyProgress: B2MonthlyProgressPoint[];
}

const PANEL_BASE_CLASS =
  "relative flex min-w-0 flex-col rounded-2xl border border-border bg-surface px-4 py-3 shadow-[0_1px_3px_0_color-mix(in_srgb,var(--shell-shadow-soft)_65%,transparent)] transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:px-5 sm:py-3.5";

export function B2SummaryMetricsStrip({
  data,
  year,
  isInitialLoading,
}: {
  data: B2SummaryMetricsData;
  year: number;
  isInitialLoading: boolean;
}) {
  const { resolvedMode } = useColorMode();
  const stripRef = useRef<HTMLElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const probePrimaryRef = useRef<HTMLSpanElement | null>(null);
  const probeMutedRef = useRef<HTMLSpanElement | null>(null);
  const probeGridRef = useRef<HTMLSpanElement | null>(null);

  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [revealProgress, setRevealProgress] = useState(0);
  const [canvasTick, setCanvasTick] = useState(0);

  const progressByMonth = useMemo<B2MonthlyProgressPoint[]>(
    () =>
      data.monthlyProgress.length === 12
        ? data.monthlyProgress
        : Array.from({ length: 12 }, (_, idx) => ({
            month: idx + 1,
            scored: 0,
            total: data.pageCount,
            pct: 0,
          })),
    [data.monthlyProgress, data.pageCount],
  );

  const monthPctsKey = progressByMonth.map((m) => m.pct).join(",");

  // Entrance stagger cho 2 khung panel (WAAPI GPU transform/opacity)
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;

    const panels = Array.from(el.querySelectorAll<HTMLElement>("[data-b2-metric-panel]"));
    const reduced = prefersReducedMotion();
    const anims: Animation[] = [];

    panels.forEach((panel, index) => {
      if (typeof panel.animate !== "function") return;
      const anim = panel.animate(
        reduced
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: "translateY(8px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
        {
          duration: reduced ? 180 : 260,
          delay: reduced ? 0 : index * 55,
          easing: EASE_OUT_UI,
          fill: "both",
        },
      );
      anims.push(anim);
    });

    return () => anims.forEach((a) => a.cancel());
  }, []);

  // Hiệu ứng sóng chấm dâng mượt từ 0 -> dữ liệu thực
  useEffect(() => {
    if (isInitialLoading) {
      setRevealProgress(0);
      return;
    }
    if (prefersReducedMotion()) {
      setRevealProgress(1);
      return;
    }
    let frameId = 0;
    const start = performance.now();
    const duration = 560;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setRevealProgress(1 - (1 - t) ** 3);
      if (t < 1) frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isInitialLoading, monthPctsKey]);

  // Theo dõi thay đổi kích thước khung để vẽ lại canvas sắc nét theo DPR
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const bump = () => setCanvasTick((t) => t + 1);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(bump) : null;
    ro?.observe(wrap);
    window.addEventListener("resize", bump);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", bump);
    };
  }, []);

  // Vẽ lưới chấm liên tục (đọc màu thật từ CSS tokens theo Light/Dark mode, 0 màu cứng)
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const raf = window.requestAnimationFrame(() => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.floor(rect.width);
      const height = Math.floor(rect.height);
      if (width < 24 || height < 24) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const primaryColor = probePrimaryRef.current
        ? getComputedStyle(probePrimaryRef.current).color
        : "currentColor";
      const mutedColor = probeMutedRef.current
        ? getComputedStyle(probeMutedRef.current).color
        : primaryColor;
      const gridColor = probeGridRef.current
        ? getComputedStyle(probeGridRef.current).color
        : mutedColor;

      const isDark = resolvedMode === "dark";
      const padY = 3;
      const innerH = Math.max(18, height - padY * 2);

      // Chấm vuông nhỏ cố định tỷ lệ theo chiều cao khóa cứng (tránh phình vòng lặp resize)
      const pitch = Math.min(9, Math.max(5.5, innerH / MATRIX_ROWS));
      const gap = Math.max(1.8, pitch * 0.28);
      const dotSize = Math.max(3.5, pitch - gap);
      const radius = Math.max(1.2, dotSize * 0.26);
      const cols = Math.max(12, Math.floor((width + gap) / pitch));
      const gridW = cols * pitch - gap;
      const gridH = MATRIX_ROWS * pitch - gap;
      const offsetX = (width - gridW) * 0.5;
      const offsetY = (height - gridH) * 0.5;

      // Vẽ đường kẻ ngang tham chiếu 0%, 25%, 50%, 75%, 100%
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      for (const tick of Y_AXIS_TICKS) {
        const y = Math.round(offsetY + gridH * (1 - tick / 100)) + 0.5;
        ctx.globalAlpha = tick === 0 ? (isDark ? 0.42 : 0.65) : isDark ? 0.14 : 0.24;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      const pcts = progressByMonth.map((m) => m.pct);
      const hasAnyData = pcts.some((p) => p > 0);
      const baseMutedAlpha = isDark ? 0.2 : 0.2;

      for (let col = 0; col < cols; col += 1) {
        const u = cols > 1 ? col / (cols - 1) : 0;
        const monthIdx = Math.min(11, Math.floor((col / cols) * 12));
        const isHovered = hoveredMonth === monthIdx + 1;
        const isDimmed = hoveredMonth !== null && !isHovered;

        const targetPct = hasAnyData ? sampleMonthCurve(pcts, u) * revealProgress : 0;
        const activeRows =
          targetPct <= 0.5 ? 0 : Math.min(MATRIX_ROWS, Math.max(1, Math.round((targetPct / 100) * MATRIX_ROWS)));

        const x = offsetX + col * pitch;

        for (let row = 0; row < MATRIX_ROWS; row += 1) {
          const rowFromBottom = row + 1;
          const y = offsetY + (MATRIX_ROWS - 1 - row) * pitch;
          const isLit = rowFromBottom <= activeRows;

          if (!isLit) {
            ctx.save();
            ctx.globalAlpha = isHovered ? baseMutedAlpha * 1.45 : baseMutedAlpha;
            ctx.fillStyle = mutedColor;
            ctx.shadowBlur = 0;
            drawRoundedSquare(ctx, x, y, dotSize, radius);
            ctx.restore();
            continue;
          }

          const heightRatio = activeRows > 1 ? rowFromBottom / activeRows : 1;
          const isNearPeak = rowFromBottom === activeRows && targetPct >= 15;
          ctx.save();
          ctx.fillStyle = primaryColor;
          ctx.globalAlpha =
            (isDimmed ? 0.35 : 1) * (isNearPeak ? 1 : 0.62 + heightRatio * 0.38);
          if (isDark && !isDimmed && heightRatio > 0.45) {
            ctx.shadowColor = primaryColor;
            ctx.shadowBlur = isHovered ? 8 : isNearPeak ? 7 : 4;
          } else {
            ctx.shadowBlur = 0;
          }
          drawRoundedSquare(ctx, x, y, dotSize, radius);
          ctx.restore();
        }
      }
    });

    return () => window.cancelAnimationFrame(raf);
  }, [canvasTick, hoveredMonth, progressByMonth, resolvedMode, revealProgress]);

  const hasAvgScore = data.avgScore !== null && Number.isFinite(data.avgScore);
  const animatedAvg = useAnimatedNumber(isInitialLoading || !hasAvgScore ? 0 : (data.avgScore ?? 0), 500);
  const animatedProposed = useAnimatedNumber(isInitialLoading ? 0 : data.proposedSum, 520);

  const formattedAvgScore = isInitialLoading || !hasAvgScore ? "—" : scoreOneDecimalFormat.format(animatedAvg);
  const formattedProposed = isInitialLoading
    ? "—"
    : data.proposedSum > 0
      ? formatVnd(animatedProposed)
      : "0 đ";
  const exactProposedTitle = formatVnd(data.proposedSum);

  return (
    <section
      ref={stripRef}
      aria-label="Tổng quan và tiến độ đánh giá lương P2"
      className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_360px]"
    >
      {/* Hidden semantic token probes so canvas reads resolved CSS colors */}
      <span ref={probePrimaryRef} aria-hidden="true" className="sr-only text-[var(--color-accent)]" />
      <span ref={probeMutedRef} aria-hidden="true" className="sr-only text-[var(--color-border-emphasized)]" />
      <span ref={probeGridRef} aria-hidden="true" className="sr-only text-[var(--color-border)]" />

      {/* 1. Tiến độ đánh giá theo tháng (biểu đồ ma trận chấm liên tục T1–T12) */}
      <article data-b2-metric-panel className={PANEL_BASE_CLASS}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold leading-tight text-primary">
              Tiến độ đánh giá theo tháng
            </h2>
            <span className="inline-flex items-center rounded-md border border-accent/25 bg-[var(--color-accent-muted)] px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-[var(--color-text-accent)]">
              {year}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-medium text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-[3px] bg-[var(--color-accent)]"
              />
              Đã có điểm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-[3px] border border-border bg-[color-mix(in_srgb,var(--color-border-emphasized)_28%,transparent)]"
              />
              Chưa có điểm
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2">
          {/* Trục Y: 100% -> 0% */}
          <div
            aria-hidden="true"
            className="flex h-[112px] shrink-0 flex-col justify-between text-right text-[10px] font-medium leading-none tabular-nums text-secondary"
          >
            {Y_AXIS_TICKS.map((tick) => (
              <span key={tick}>{tick}%</span>
            ))}
          </div>

          {/* Vùng vẽ ma trận (khóa cứng chiều cao + canvas absolute để không bao giờ phình layout) */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div
              ref={canvasWrapRef}
              onMouseLeave={() => setHoveredMonth(null)}
              className={`relative h-[112px] w-full shrink-0 overflow-hidden ${isInitialLoading ? "animate-pulse" : ""}`}
            >
              <canvas
                ref={canvasRef}
                aria-hidden="true"
                className="absolute inset-0 block h-full w-full"
              />

              <div
                role="group"
                aria-label={`Biểu đồ tiến độ đánh giá lương P2 năm ${year} theo 12 tháng`}
                className="absolute inset-0 grid grid-cols-12"
              >
                {progressByMonth.map((entry, idx) => {
                  const tooltipAlignClass =
                    idx === 0
                      ? "left-0"
                      : idx === 11
                        ? "right-0"
                        : "left-1/2 -translate-x-1/2";
                  const tooltipText =
                    entry.total > 0
                      ? `T${entry.month}/${year}: ${entry.scored}/${entry.total} đã có điểm (${entry.pct}%)`
                      : `T${entry.month}/${year}: Chưa có dữ liệu`;
                  const isActive = hoveredMonth === entry.month;

                  return (
                    <div
                      key={entry.month}
                      tabIndex={0}
                      aria-label={tooltipText}
                      onMouseEnter={() => setHoveredMonth(entry.month)}
                      onFocus={() => setHoveredMonth(entry.month)}
                      onBlur={() => setHoveredMonth((prev) => (prev === entry.month ? null : prev))}
                      className={`group relative h-full cursor-default rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent/60 ${
                        isActive ? "bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]" : ""
                      }`}
                    >
                      <span
                        role="tooltip"
                        className={`pointer-events-none absolute -top-9 z-30 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold tabular-nums text-primary opacity-0 shadow-[0_8px_20px_-8px_var(--shell-shadow-strong)] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 ${tooltipAlignClass}`}
                      >
                        {tooltipText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Trục X: T1..T12 */}
            <div
              aria-hidden="true"
              className="grid h-5 grid-cols-12 items-end text-center text-[10px] font-medium tabular-nums text-secondary"
            >
              {progressByMonth.map((entry) => (
                <span
                  key={entry.month}
                  className={`leading-none transition-colors ${
                    hoveredMonth === entry.month ? "font-bold text-primary" : ""
                  }`}
                >
                  T{entry.month}
                </span>
              ))}
            </div>
          </div>
        </div>
      </article>

      {/* 2. Tổng quan (Điểm trung bình + Tổng thưởng đề xuất trên trang hiện tại) */}
      <article
        data-b2-metric-panel
        className={`${PANEL_BASE_CLASS} justify-between gap-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold leading-tight text-primary">Tổng quan</h2>
          <span
            className="truncate text-[11px] font-medium text-secondary"
            title={`Hiển thị ${intFormat.format(data.pageCount)} / ${intFormat.format(data.total)} nhân sự`}
          >
            Trên trang này
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-center gap-2.5">
          {/* Điểm trung bình */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ribbon-purple-border)] bg-[var(--ribbon-purple-bg)] text-[var(--ribbon-purple-ink)]">
              <Star className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-secondary">Điểm trung bình</p>
              {isInitialLoading ? (
                <div className="mt-1 h-7 w-20 animate-pulse rounded-md bg-muted" />
              ) : (
                <p className="mt-0.5 flex items-baseline gap-1.5 truncate">
                  <span className="text-[24px] font-extrabold leading-tight tracking-tight tabular-nums text-primary">
                    {formattedAvgScore}
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-secondary">/ 100</span>
                </p>
              )}
            </div>
          </div>

          <div className="h-px w-full bg-border/60" aria-hidden="true" />

          {/* Tổng thưởng đề xuất */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ribbon-green-border)] bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)]">
              <Wallet className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-secondary">Tổng thưởng đề xuất</p>
              {isInitialLoading ? (
                <div className="mt-1 h-7 w-32 animate-pulse rounded-md bg-muted" />
              ) : (
                <p
                  title={exactProposedTitle}
                  className="mt-0.5 truncate text-[21px] font-extrabold leading-tight tracking-tight tabular-nums text-[var(--ribbon-green-ink)]"
                >
                  {formattedProposed}
                </p>
              )}
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
