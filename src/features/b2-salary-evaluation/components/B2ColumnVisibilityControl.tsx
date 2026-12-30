"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Award,
  Banknote,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  Columns3,
  Eye,
  Percent,
  StickyNote,
  Target,
  Wallet,
} from "lucide-react";

export type B2OrgColumnKey = "org" | "jobTitle";

export type B2MonthlyMetricColumnKey =
  | "view"
  | "contractIncome"
  | "baseBonus"
  | "score"
  | "coefficient"
  | "standardDays"
  | "bonusDays"
  | "proposedAmount"
  | "note";

export type B2ToggleableColumnKey = B2OrgColumnKey | B2MonthlyMetricColumnKey;

export interface B2ColumnOption {
  key: B2ToggleableColumnKey;
  label: string;
  shortLabel: string;
  group: "org" | "month";
  groupStart?: boolean;
  widthPx: number;
  align: "left" | "center" | "right";
  icon: React.ComponentType<{ className?: string }>;
}

export const B2_TOGGLEABLE_COLUMNS: readonly B2ColumnOption[] = [
  {
    key: "org",
    label: "Đơn vị & Phòng ban",
    shortLabel: "Đơn vị / PB",
    group: "org",
    widthPx: 196,
    align: "left",
    icon: Building2,
  },
  {
    key: "jobTitle",
    label: "Chức danh",
    shortLabel: "Chức danh",
    group: "org",
    widthPx: 164,
    align: "left",
    icon: Briefcase,
  },
  {
    key: "view",
    label: "Xem chi tiết phiếu P2",
    shortLabel: "Xem",
    group: "month",
    groupStart: true,
    widthPx: 60,
    align: "center",
    icon: Eye,
  },
  {
    key: "contractIncome",
    label: "Tổng thu nhập HĐLĐ",
    shortLabel: "Thu nhập HĐLĐ",
    group: "month",
    widthPx: 118,
    align: "right",
    icon: Wallet,
  },
  {
    key: "baseBonus",
    label: "P2 mục tiêu",
    shortLabel: "P2 mục tiêu",
    group: "month",
    widthPx: 106,
    align: "right",
    icon: Target,
  },
  {
    key: "score",
    label: "Điểm P2",
    shortLabel: "Điểm P2",
    group: "month",
    widthPx: 76,
    align: "center",
    icon: Award,
  },
  {
    key: "coefficient",
    label: "Hệ số thưởng NL",
    shortLabel: "Hệ số NL",
    group: "month",
    widthPx: 82,
    align: "center",
    icon: Percent,
  },
  {
    key: "standardDays",
    label: "Ngày công chuẩn (Nqđ)",
    shortLabel: "Công chuẩn",
    group: "month",
    widthPx: 88,
    align: "center",
    icon: CalendarCheck,
  },
  {
    key: "bonusDays",
    label: "Ngày công tính thưởng (Ntt)",
    shortLabel: "Công thưởng",
    group: "month",
    widthPx: 92,
    align: "center",
    icon: CalendarClock,
  },
  {
    key: "proposedAmount",
    label: "Số tiền thưởng",
    shortLabel: "Tiền thưởng",
    group: "month",
    widthPx: 118,
    align: "right",
    icon: Banknote,
  },
  {
    key: "note",
    label: "Ghi chú",
    shortLabel: "Ghi chú",
    group: "month",
    widthPx: 140,
    align: "left",
    icon: StickyNote,
  },
] as const;

export const B2_ALL_COLUMN_KEYS: readonly B2ToggleableColumnKey[] = B2_TOGGLEABLE_COLUMNS.map(
  (c) => c.key,
);

export function createDefaultVisibleColumns(): Set<B2ToggleableColumnKey> {
  return new Set(B2_ALL_COLUMN_KEYS);
}

const RAIL_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";
const RAIL_DURATION_MS = 380;

interface HoverTooltipState {
  label: string;
  x: number;
  y: number;
}

/**
 * Thanh bật/tắt cột hiển thị học nguyên bản cơ chế Web Animations API từ QLTS.Web:
 * - Các nút tròn nổi 44px được tính khoảng cách thực từ mép phải rail -> xếp chồng sau nút "Cột hiển thị"
 *   và trượt xòe đều từ phải sang trái (ngắt giữa chừng mượt mà, 0 layout reflow).
 * - Tooltip render qua portal lên document.body nên không bao giờ bị cắt bởi overflow của rail hay khung bảng.
 * - Mỗi cột tháng tính là 1 cột duy nhất và ẩn/hiện đồng loạt cho cả 12 tháng.
 */
export function B2ColumnVisibilityControl({
  visibleColumns,
  onToggle,
  monthScopeLabel = "cả 12 tháng",
}: {
  visibleColumns: ReadonlySet<B2ToggleableColumnKey>;
  onToggle: (key: B2ToggleableColumnKey) => void;
  monthScopeLabel?: string;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const animationsRef = useRef<Animation[]>([]);
  const openRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [isPanelHidden, setIsPanelHidden] = useState(true);
  const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);

  const totalCount = B2_TOGGLEABLE_COLUMNS.length;
  const activeCount = B2_TOGGLEABLE_COLUMNS.reduce(
    (sum, col) => sum + (visibleColumns.has(col.key) ? 1 : 0),
    0,
  );

  const setRailOpen = useCallback((next: boolean, instant = false) => {
    const panel = panelRef.current;
    const options = optionsRef.current;
    const toggle = toggleRef.current;
    if (!panel || !options || !toggle) return;

    const buttons = Array.from(options.querySelectorAll<HTMLButtonElement>("button"));
    const wasHidden = panel.hidden;
    const interrupted = animationsRef.current.length > 0;
    const currentFrames = buttons.map((btn) => {
      const style = window.getComputedStyle(btn);
      return { transform: style.transform, opacity: style.opacity };
    });

    animationsRef.current.forEach((anim) => anim.cancel());
    animationsRef.current = [];

    openRef.current = next;
    setIsOpen(next);
    setTooltip(null);

    panel.inert = !next;
    if (!next && panel.contains(document.activeElement)) {
      toggle.focus({ preventScroll: true });
    }

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (instant || prefersReduced || buttons.length === 0 || typeof buttons[0].animate !== "function") {
      panel.hidden = !next;
      setIsPanelHidden(!next);
      return;
    }

    panel.hidden = false;
    setIsPanelHidden(false);
    if (wasHidden) panel.scrollLeft = 0;

    const edge = panel.getBoundingClientRect().right;
    const running = buttons.map((btn, index) => {
      const targetOpacity = btn.disabled ? 0.6 : 1;
      const distance = Math.max(0, edge - btn.getBoundingClientRect().right + 22);
      const stacked = `translateX(${distance}px) scale(0.94)`;
      const from =
        interrupted && !wasHidden
          ? currentFrames[index]
          : { transform: next ? stacked : "none", opacity: next ? 0 : targetOpacity };

      return btn.animate(
        [
          { ...from, easing: RAIL_EASING },
          {
            transform: next ? "translateX(0) scale(1)" : stacked,
            opacity: next ? targetOpacity : 0,
          },
        ],
        {
          duration: RAIL_DURATION_MS,
          delay: Math.min((next ? buttons.length - 1 - index : index) * 14, 98),
          fill: "both",
        },
      );
    });

    animationsRef.current = running;
    void Promise.allSettled(running.map((anim) => anim.finished)).then(() => {
      if (animationsRef.current !== running) return;
      const shouldHide = !openRef.current;
      panel.hidden = shouldHide;
      setIsPanelHidden(shouldHide);
      animationsRef.current = [];
      running.forEach((anim) => anim.cancel());
    });
  }, []);

  // Khởi tạo trạng thái đóng ban đầu & hỗ trợ Escape + wheel cuộn ngang rail
  useEffect(() => {
    const panel = panelRef.current;
    const root = rootRef.current;
    if (!panel || !root) return;

    panel.hidden = true;
    panel.inert = true;

    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || panel.scrollWidth <= panel.clientWidth) {
        return;
      }
      const prev = panel.scrollLeft;
      panel.scrollLeft += event.deltaY;
      if (panel.scrollLeft !== prev) event.preventDefault();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !openRef.current) return;
      event.preventDefault();
      setRailOpen(false, true);
      toggleRef.current?.focus({ preventScroll: true });
    };

    panel.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("keydown", onKeyDown);

    return () => {
      panel.removeEventListener("wheel", onWheel);
      root.removeEventListener("keydown", onKeyDown);
      animationsRef.current.forEach((anim) => anim.cancel());
      animationsRef.current = [];
    };
  }, [setRailOpen]);

  const showButtonTooltip = (btn: HTMLButtonElement, label: string) => {
    const rect = btn.getBoundingClientRect();
    setTooltip({
      label,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });
  };

  return (
    <div
      ref={rootRef}
      className="flex h-[56px] min-w-0 flex-1 items-center justify-end gap-1.5"
    >
      {/* Rail trượt ngang giống QLTS.Web — khóa cứng chiều cao 56px khớp container để 0px giật dọc */}
      <div
        ref={panelRef}
        hidden={isPanelHidden}
        className="h-[56px] min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&[hidden]]:hidden"
      >
        <div
          ref={optionsRef}
          role="group"
          aria-label="Chọn cột hiển thị"
          className="flex h-10 w-max items-center gap-1.5 px-2"
        >
          {B2_TOGGLEABLE_COLUMNS.map((col) => {
            const Icon = col.icon;
            const isVisible = visibleColumns.has(col.key);
            const labelWithScope =
              col.group === "month" ? `${col.label} (${monthScopeLabel})` : col.label;

            return (
              <button
                key={col.key}
                type="button"
                aria-pressed={isVisible}
                aria-label={`${labelWithScope} — ${isVisible ? "Đang hiện" : "Đang ẩn"}`}
                onClick={() => {
                  setTooltip(null);
                  onToggle(col.key);
                }}
                onMouseEnter={(e) => showButtonTooltip(e.currentTarget, labelWithScope)}
                onMouseLeave={() => setTooltip(null)}
                onFocus={(e) => showButtonTooltip(e.currentTarget, labelWithScope)}
                onBlur={() => setTooltip(null)}
                className={`grid h-10 w-10 shrink-0 origin-bottom cursor-pointer place-items-center rounded-full border p-0 transition-[color,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none ${
                  col.groupStart ? "ml-2" : ""
                } ${
                  isVisible
                    ? "border-accent bg-accent text-[var(--color-on-accent)] shadow-[inset_0_1px_0_color-mix(in_srgb,var(--shell-on-wedge)_32%,transparent),inset_0_-2px_0_color-mix(in_srgb,var(--color-text-primary)_20%,transparent),0_2px_5px_var(--shell-shadow-strong)] hover:shadow-[inset_0_1px_0_color-mix(in_srgb,var(--shell-on-wedge)_36%,transparent),inset_0_-2px_0_color-mix(in_srgb,var(--color-text-primary)_22%,transparent),0_4px_9px_var(--shell-shadow-strong)]"
                    : "border-border bg-surface text-secondary shadow-[inset_0_1px_0_color-mix(in_srgb,var(--shell-on-wedge)_32%,transparent),inset_0_-2px_0_color-mix(in_srgb,var(--color-text-primary)_12%,transparent),0_2px_5px_var(--shell-shadow-strong)] hover:border-accent hover:text-primary hover:shadow-[inset_0_1px_0_color-mix(in_srgb,var(--shell-on-wedge)_36%,transparent),inset_0_-2px_0_color-mix(in_srgb,var(--color-text-primary)_14%,transparent),0_4px_9px_var(--shell-shadow-strong)]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Nút pill Cột hiển thị X/10 */}
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={isOpen}
        aria-label="Cột hiển thị"
        onClick={(e) => {
          const isKeyboard = e.detail === 0;
          const next = !openRef.current;
          setRailOpen(next, isKeyboard);
          if (next && isKeyboard) {
            window.requestAnimationFrame(() => {
              optionsRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({
                preventScroll: true,
              });
            });
          }
        }}
        className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 text-[13px] font-semibold transition-[background-color,border-color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          isOpen
            ? "border-accent bg-blue-subtle/70 text-primary ring-2 ring-accent/25"
            : "border-border bg-surface text-primary hover:border-accent hover:bg-blue-subtle/50"
        }`}
      >
        <Columns3 className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="hidden sm:inline">Cột hiển thị</span>
        <span className="rounded-md bg-blue-subtle px-1.5 py-0.5 text-xs font-bold tabular-nums text-blue-vivid">
          {activeCount}/{totalCount}
        </span>
        <ChevronLeft
          className={`h-3.5 w-3.5 text-secondary transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
            isOpen ? "rotate-180" : "rotate-0"
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Portal Tooltip lên body — không bao giờ bị cắt bởi overflow */}
      {tooltip && typeof document !== "undefined"
        ? createPortal(
            <div
              role="tooltip"
              style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
              className="pointer-events-none fixed z-[9999] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs font-semibold text-primary shadow-lg"
            >
              {tooltip.label}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
