"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ChevronDown, ChevronUp, Crown, Star } from "lucide-react";
import { AppIconButton } from "@/components/ds/Buttons";
import { CompanyChip, hashAvatarTone } from "@/components/ds/DomainBadges";
import { STATS_NUMBER_FORMATTER } from "@/features/statistics/constants";
import { formatPercent, formatScoreFixed } from "@/features/statistics/utils/formatters";
import type {
  DashboardCompanyStanding,
  DashboardLeaderboardEntry,
  DashboardLeaderboardTab,
} from "../types";

interface VerticalRollerItem {
  id: string;
  rank: number;
  rankLabel: string;
  name: string;
  subLabel: string;
  initials: string;
  avatarTone: number;
  companyId: number;
  companyCode: string;
  companyName: string;
  scoreDisplay: string;
  statusTag: string;
  statusTone: "gold" | "green" | "blue" | "muted";
  isCurrentUser: boolean;
}

interface Dashboard2VerticalRollerProps {
  activeTab: DashboardLeaderboardTab;
  entries: DashboardLeaderboardEntry[];
  companies: DashboardCompanyStanding[];
  avgScore: number;
  selectedCompanyId: string;
  masterProgress: number;
  onToggleCompany: (companyId: number) => void;
}

const SPRING_STIFFNESS = 195;
const SPRING_DAMPING = 26;
const WHEEL_PX_PER_ITEM = 90;
const DRAG_PX_PER_ITEM = 52;
const WHEEL_SNAP_DELAY_MS = 110;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Computes 3D vertical perspective depth + atmospheric background fade:
 * - Shows 4 floating cards cleanly (offset -1 .. +2/+3)
 * - Active front card (offset ~0) pops forward sharp & bright
 * - Receding cards gently shrink, tilt back, and dissolve into the backdrop
 */
function computeVerticalCardStyle(offset: number): {
  style: CSSProperties;
  isFront: boolean;
} {
  const inWindow = offset >= -1.35 && offset <= 3.35;
  if (!inWindow) {
    return {
      isFront: false,
      style: {
        opacity: 0,
        visibility: "hidden",
        pointerEvents: "none",
        transform: `translate3d(0, ${offset < 0 ? -84 : 186}px, -180px) scale(0.76)`,
        zIndex: 1,
      },
    };
  }

  const y =
    offset < 0
      ? offset * 48
      : offset <= 1
        ? offset * 52
        : 52 + (offset - 1) * 44;

  const absDist = Math.abs(offset);
  const depthZ = -Math.min(180, absDist * 48 + Math.max(0, offset - 1) * 18);
  const rotateX = clamp(-offset * 10, -24, 16);
  const scale = clamp(1 - absDist * 0.055 - Math.max(0, offset - 1) * 0.02, 0.76, 1);

  let opacity = 1;
  if (offset < 0) {
    opacity = clamp(1 - Math.abs(offset) * 0.72, 0, 1);
  } else if (offset <= 1.2) {
    opacity = clamp(1 - offset * 0.22, 0.72, 1);
  } else if (offset <= 2.3) {
    opacity = clamp(0.74 - (offset - 1.2) * 0.34, 0.26, 0.74);
  } else {
    opacity = clamp(0.36 - (offset - 2.3) * 0.36, 0, 0.36);
  }

  const blurPx = absDist > 1.25 ? Math.min(1.6, (absDist - 1.25) * 0.9) : 0;
  const zIndex = Math.round(40 - absDist * 10);
  const isFront = absDist < 0.36;

  return {
    isFront,
    style: {
      transform: `translate3d(0, ${y.toFixed(2)}px, ${depthZ.toFixed(2)}px) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
      opacity: Number(opacity.toFixed(3)),
      filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
      zIndex,
      visibility: opacity < 0.02 ? "hidden" : "visible",
      pointerEvents: opacity < 0.14 ? "none" : "auto",
    },
  };
}

export function Dashboard2VerticalRoller({
  activeTab,
  entries,
  companies,
  avgScore,
  selectedCompanyId,
  masterProgress,
  onToggleCompany,
}: Dashboard2VerticalRollerProps) {
  const items: VerticalRollerItem[] =
    activeTab === "individual"
      ? entries.map((emp) => {
          const hasScore = emp.totalScore > 0;
          const aboveAvg = hasScore && emp.totalScore >= avgScore;
          return {
            id: emp.key,
            rank: emp.rank,
            rankLabel: emp.isTied ? `=${emp.rank}` : `#${emp.rank}`,
            name: emp.fullName,
            subLabel: emp.systemCode || emp.company.name,
            initials: emp.initials,
            avatarTone: hashAvatarTone(emp.key || emp.fullName),
            companyId: emp.company.id,
            companyCode: emp.company.code,
            companyName: emp.company.name,
            scoreDisplay: `${formatScoreFixed(emp.totalScore * masterProgress)} đ`,
            statusTag: !hasScore
              ? "Chưa chấm"
              : emp.rank === 1
                ? "Dẫn đầu"
                : aboveAvg
                  ? "Trên TB"
                  : `${emp.deltaFromLeader.toFixed(1)} đ`,
            statusTone: !hasScore
              ? "muted"
              : emp.rank === 1
                ? "gold"
                : aboveAvg
                  ? "green"
                  : "blue",
            isCurrentUser: emp.isCurrentUser,
          };
        })
      : companies.map((co, idx) => ({
          id: String(co.company.id),
          rank: idx + 4,
          rankLabel: `#${idx + 4}`,
          name: co.company.name,
          subLabel: `${STATS_NUMBER_FORMATTER.format(co.doneCount)}/${STATS_NUMBER_FORMATTER.format(co.total)} hồ sơ xong`,
          initials: co.company.code.slice(0, 3),
          avatarTone: idx % 6,
          companyId: co.company.id,
          companyCode: co.company.code,
          companyName: co.company.name,
          scoreDisplay: formatPercent(co.completionPct * masterProgress),
          statusTag:
            co.excellentCount > 0 ? `${co.excellentCount} XS` : `${co.total} hồ sơ`,
          statusTone: co.completionPct >= 75 ? "green" : co.completionPct > 0 ? "blue" : "muted",
          isCurrentUser: String(co.company.id) === selectedCompanyId,
        }));

  const total = items.length;
  const maxIndex = Math.max(0, total - 1);

  const [position, setPosition] = useState(0);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const velRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const wheelSnapTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const dragRef = useRef<{
    active: boolean;
    startY: number;
    startPos: number;
    moved: boolean;
  }>({ active: false, startY: 0, startPos: 0, moved: false });

  const startSpring = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const displacement = posRef.current - targetRef.current;
      const force = -SPRING_STIFFNESS * displacement - SPRING_DAMPING * velRef.current;
      velRef.current += force * dt;
      posRef.current += velRef.current * dt;

      if (Math.abs(displacement) < 0.0015 && Math.abs(velRef.current) < 0.002) {
        posRef.current = targetRef.current;
        velRef.current = 0;
        setPosition(posRef.current);
        rafRef.current = null;
        return;
      }

      setPosition(posRef.current);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const goToIndex = useCallback(
    (idx: number) => {
      const next = clamp(Math.round(idx), 0, Math.max(0, total - 1));
      targetRef.current = next;
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        posRef.current = next;
        velRef.current = 0;
        setPosition(next);
        return;
      }
      startSpring();
    },
    [startSpring, total],
  );

  useEffect(() => {
    const clampedTarget = clamp(targetRef.current, 0, maxIndex);
    if (clampedTarget !== targetRef.current || posRef.current > maxIndex) {
      targetRef.current = clampedTarget;
      posRef.current = clamp(posRef.current, 0, maxIndex);
      setPosition(posRef.current);
    }
  }, [maxIndex]);

  useEffect(() => {
    targetRef.current = 0;
    posRef.current = 0;
    velRef.current = 0;
    setPosition(0);
  }, [activeTab]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || total <= 1) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 1) return;
      const scrollingDown = e.deltaY > 0;
      const atTop = targetRef.current <= 0.01 && posRef.current <= 0.01;
      const atBottom = targetRef.current >= maxIndex - 0.01 && posRef.current >= maxIndex - 0.01;

      if ((!scrollingDown && atTop) || (scrollingDown && atBottom)) {
        return;
      }

      e.preventDefault();
      const deltaIdx = e.deltaY / WHEEL_PX_PER_ITEM;
      targetRef.current = clamp(targetRef.current + deltaIdx, 0, maxIndex);
      startSpring();

      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current);
      }
      wheelSnapTimerRef.current = window.setTimeout(() => {
        targetRef.current = clamp(Math.round(targetRef.current), 0, maxIndex);
        startSpring();
        wheelSnapTimerRef.current = null;
      }, WHEEL_SNAP_DELAY_MS);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current);
      }
    };
  }, [maxIndex, startSpring, total]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (wheelSnapTimerRef.current !== null) window.clearTimeout(wheelSnapTimerRef.current);
    };
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if ((e.target as HTMLElement).closest("button[data-unit-btn='true']")) return;
    dragRef.current = {
      active: true,
      startY: e.clientY,
      startPos: posRef.current,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dy) > 5) dragRef.current.moved = true;
    const nextPos = clamp(dragRef.current.startPos - dy / DRAG_PX_PER_ITEM, 0, maxIndex);
    targetRef.current = nextPos;
    posRef.current = nextPos;
    velRef.current = 0;
    setPosition(nextPos);
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    targetRef.current = clamp(Math.round(posRef.current), 0, maxIndex);
    startSpring();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault();
      goToIndex(Math.round(targetRef.current) + 1);
    } else if (e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault();
      goToIndex(Math.round(targetRef.current) - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      goToIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goToIndex(maxIndex);
    }
  };

  if (total === 0) return null;

  const activeIdx = clamp(Math.round(position), 0, maxIndex);

  return (
    <div
      className="flex w-[min(520px,100%)] flex-col gap-1 border-none bg-transparent p-0 shadow-none"
      aria-label="Danh sách bảng xếp hạng cuộn nổi 3D"
    >
      {/* Frameless ultra-minimal floating micro-controls */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold tracking-[0.025em] uppercase text-secondary">
            {activeTab === "individual" ? "Nhóm bám đuổi" : "Đơn vị tiếp theo"}
          </span>
          <span className="text-[11px] font-extrabold tabular-nums text-primary">
            {activeIdx + 1}/{total}
          </span>
        </div>

        {total > 1 ? (
          <div className="inline-flex items-center gap-[3px]">
            <AppIconButton
              label="Cuộn lên hạng trước"
              variant="secondary"
              size="sm"
              isDisabled={activeIdx <= 0}
              onClick={() => goToIndex(activeIdx - 1)}
              icon={<ChevronUp className="h-3.5 w-3.5" />}
            />
            <AppIconButton
              label="Cuộn xuống hạng tiếp theo"
              variant="secondary"
              size="sm"
              isDisabled={activeIdx >= maxIndex}
              onClick={() => goToIndex(activeIdx + 1)}
              icon={<ChevronDown className="h-3.5 w-3.5" />}
            />
          </div>
        ) : null}
      </div>

      {/* Completely frameless 3D vertical deck floating directly on the atmospheric horizon */}
      <div className="flex min-w-0 items-center gap-[0.55rem]">
        <div
          ref={stageRef}
          className="ds-d2-roller-stage"
          tabIndex={0}
          role="listbox"
          aria-label="Cuộn dọc xem tiếp bảng xếp hạng"
          aria-activedescendant={items[activeIdx] ? `d2-roller-${items[activeIdx].id}` : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          {items.map((item, idx) => {
            const offset = idx - position;
            const { style, isFront } = computeVerticalCardStyle(offset);
            const tier =
              item.rank === 1
                ? "gold"
                : item.rank === 2
                  ? "silver"
                  : item.rank === 3
                    ? "bronze"
                    : undefined;

            return (
              <div
                key={item.id}
                id={`d2-roller-${item.id}`}
                role="option"
                aria-selected={isFront}
                className="ds-d2-roller-card"
                data-front={isFront ? "true" : "false"}
                data-tier={tier}
                data-current-user={item.isCurrentUser ? "true" : undefined}
                style={style}
                onClick={() => {
                  if (dragRef.current.moved) return;
                  if (!isFront) goToIndex(idx);
                }}
              >
                <span className="ds-d2-roller-rank" data-tier={tier}>
                  {item.rank === 1 ? <Crown className="h-3 w-3" aria-hidden="true" /> : null}
                  <span>{item.rankLabel}</span>
                </span>

                <span
                  className="ds-avatar-grad h-[30px] w-[30px] rounded-full text-[11px] font-extrabold"
                  data-tone={item.avatarTone}
                  aria-hidden="true"
                >
                  {item.initials}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate text-[12.5px] font-bold text-primary" title={item.name}>
                      {item.name}
                    </span>
                    {item.isCurrentUser ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[var(--d2-ember)] px-1.5 py-px text-[11px] font-extrabold text-[var(--color-on-dark)]">
                        <Star className="h-2.5 w-2.5" aria-hidden="true" />
                        Bạn
                      </span>
                    ) : null}
                  </div>
                  <div className="truncate text-[11px] tabular-nums text-secondary">
                    {item.subLabel}
                  </div>
                </div>

                <button
                  type="button"
                  data-unit-btn="true"
                  className="hidden shrink-0 cursor-pointer items-center rounded-[7px] border border-[var(--d2-glass-border)] bg-[color-mix(in_srgb,var(--color-background-surface)_70%,transparent)] px-1.5 py-[1.5px] transition-colors duration-150 hover:border-[var(--d2-ember)] hover:text-primary min-[761px]:inline-flex"
                  title={`Lọc theo ${item.companyName}`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onToggleCompany(item.companyId);
                  }}
                >
                  <CompanyChip
                    companyCode={item.companyCode}
                    companyName={item.companyName}
                    size="sm"
                  />
                </button>

                <div className="flex min-w-[64px] shrink-0 flex-col items-end leading-[1.16] tabular-nums">
                  <strong className="text-[12.5px] font-extrabold text-primary">
                    {item.scoreDisplay}
                  </strong>
                  <span
                    className={`text-[11px] font-bold ${
                      item.statusTone === "gold"
                        ? "text-[var(--d2-gold-ink)]"
                        : item.statusTone === "green"
                          ? "text-[var(--ribbon-green-ink)]"
                          : "text-secondary"
                    }`}
                  >
                    {item.statusTag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Minimal vertical dot rail floating on the right */}
        {total > 1 ? (
          <div className="flex shrink-0 flex-col items-center gap-[5px] px-px py-1" aria-label="Vị trí cuộn bảng xếp hạng">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="ds-d2-roller-dot"
                data-active={idx === activeIdx ? "true" : "false"}
                title={`${item.rankLabel} · ${item.name} (${item.scoreDisplay})`}
                aria-label={`Đi tới ${item.rankLabel} ${item.name}`}
                onClick={() => goToIndex(idx)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
