"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Check,
  Clock,
  Crown,
  Sparkles,
  Trophy,
} from "lucide-react";
import { AppToggleButton } from "@/components/ds/Buttons";
import { ActiveFilterChips } from "@/components/ds/FilterBar";
import { PageFrame } from "@/components/ds/PageLayout";
import { STATS_NUMBER_FORMATTER } from "@/features/statistics/constants";
import { formatScoreFixed } from "@/features/statistics/utils/formatters";
import { useAnimatedProgress } from "../hooks/useCountUp";
import { useDashboardData } from "../hooks/useDashboardData";
import type {
  DashboardLeaderboardEntry,
  DashboardLeaderboardTab,
} from "../types";
import { Dashboard2CinematicBackdrop } from "./Dashboard2CinematicBackdrop";
import { Dashboard2VerticalRoller } from "./Dashboard2VerticalRoller";
import { DashboardApprovalTabs } from "./DashboardApprovalFlowCard";
import { DashboardLeaderboardTabs, DashboardZeroScoreToggle } from "./DashboardLeaderboardControls";
import { DashboardPersonalCard } from "./DashboardPersonalCard";
import { DashboardScoreTierBars } from "./DashboardScoreDistributionCard";
import { DashboardTopBar } from "./DashboardTopBar";

const D2_MOTION_STORAGE_KEY = "dcg_kpi_d2_motion_v1";

const D2_TL_TAG_STATE_CLASSES: Record<"done" | "current" | "rejected" | "pending", string> = {
  done: "bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)]",
  current: "bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)]",
  rejected: "bg-[var(--ribbon-red-bg)] text-[var(--ribbon-red-ink)]",
  pending: "bg-[var(--ribbon-neutral-bg)] text-[var(--ribbon-neutral-ink)]",
};

function getD2PodiumGridClass(count: number): string {
  const cols =
    count === 1
      ? "grid-cols-[minmax(0,210px)] justify-center"
      : count === 2
        ? "grid-cols-[repeat(2,minmax(0,200px))] justify-center"
        : "grid-cols-3";
  return `grid w-[min(520px,100%)] items-end gap-2 min-[761px]:gap-[0.85rem] ${cols}`;
}

export function Dashboard2View() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const vm = useDashboardData();
  const [activeTab, setActiveTab] = useState<DashboardLeaderboardTab>("individual");
  const [backdropMotion, setBackdropMotion] = useState<boolean>(true);

  useEffect(() => {
    try {
      const savedMotion = window.localStorage.getItem(D2_MOTION_STORAGE_KEY);
      if (savedMotion === "off") {
        setBackdropMotion(false);
      }
    } catch {
      // Ignore storage access errors in restricted browser contexts
    }
  }, []);

  const handleToggleBackdropMotion = useCallback(() => {
    setBackdropMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(D2_MOTION_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const masterReady = vm.statsRestricted ? !vm.myBusy : !vm.leaderboardBusy && !vm.statsBusy;
  const masterProgress = useAnimatedProgress({
    active: masterReady,
    durationMs: 780,
    delayMs: 60,
    replayKey: `${vm.selectedPeriodId}:${vm.selectedCompanyId}:${activeTab}:${vm.hideZeroScores ? "nz" : "all"}`,
  });

  const zeroScoreCount = useMemo(
    () => vm.leaderboardEntries.filter((e) => e.totalScore <= 0).length,
    [vm.leaderboardEntries],
  );
  const visibleEntries = useMemo<DashboardLeaderboardEntry[]>(() => {
    if (!vm.hideZeroScores) return vm.leaderboardEntries;
    return vm.leaderboardEntries.filter((e) => e.totalScore > 0);
  }, [vm.hideZeroScores, vm.leaderboardEntries]);

  const top3Entries = useMemo(() => visibleEntries.slice(0, 3), [visibleEntries]);
  const restEntries = useMemo(() => visibleEntries.slice(3, 10), [visibleEntries]);
  const podiumOrdered = useMemo(() => {
    if (top3Entries.length === 0) return [];
    if (top3Entries.length === 1) {
      return [{ entry: top3Entries[0], tier: "gold" as const, slot: "first" as const }];
    }
    if (top3Entries.length === 2) {
      return [
        { entry: top3Entries[0], tier: "gold" as const, slot: "first" as const },
        { entry: top3Entries[1], tier: "silver" as const, slot: "second" as const },
      ];
    }
    return [
      { entry: top3Entries[1], tier: "silver" as const, slot: "second" as const },
      { entry: top3Entries[0], tier: "gold" as const, slot: "first" as const },
      { entry: top3Entries[2], tier: "bronze" as const, slot: "third" as const },
    ];
  }, [top3Entries]);

  const top3Companies = useMemo(() => vm.companyStandings.slice(0, 3), [vm.companyStandings]);
  const restCompanies = useMemo(() => vm.companyStandings.slice(3, 10), [vm.companyStandings]);

  const excellentCount = useMemo(
    () => vm.scoreTiers.find((t) => t.key === "1.0")?.count ?? 0,
    [vm.scoreTiers],
  );
  const excellentPct =
    vm.kpiSummary.scoreTotal > 0 ? (excellentCount / vm.kpiSummary.scoreTotal) * 100 : 0;

  const latestUnreadNoti = vm.recentNotifications[0] ?? null;
  const flowNodes = vm.latestFlow?.nodes ?? [];
  const flowRingR = 10;
  const flowRingCirc = 2 * Math.PI * flowRingR;
  const flowRingOffset =
    flowRingCirc * (1 - ((vm.latestFlow?.progressPct ?? 0) / 100) * masterProgress);

  return (
    <PageFrame>
      <div ref={stageRef} className="ds-d2-stage">
        {/* ═══ INTERACTIVE CINEMATIC 3D PARALLAX BACKDROP + PARTICLE CANVAS ═══ */}
        <Dashboard2CinematicBackdrop stageRef={stageRef} animated={backdropMotion} />

        <DashboardTopBar data={vm} mode="spatial">
          <div className="max-w-full justify-self-center">
            <DashboardLeaderboardTabs value={activeTab} onChange={setActiveTab} />
          </div>
        </DashboardTopBar>
        {/* ═══ 3-COLUMN SPATIAL COCKPIT (LEFT WING · CENTER HERO PODIUM + FLOATING 3D ROLLER · RIGHT WING) ═══ */}
        <div className="relative z-[3] my-auto grid grid-cols-1 items-center gap-4 min-[1221px]:grid-cols-[clamp(296px,23.5vw,336px)_minmax(0,1fr)_clamp(296px,23.5vw,336px)]">
          {/* ─── LEFT WING ─── */}
          <div className="grid min-w-0 grid-cols-1 gap-[0.85rem] min-[761px]:grid-cols-2 min-[1221px]:flex min-[1221px]:flex-col">
            {/* Panel 1: Hồ sơ KPI của tôi (full interactive personal card styled in spatial glass) */}
            <DashboardPersonalCard
              loading={vm.myBusy}
              historyLoading={vm.myHistoryBusy}
              periodName={vm.selectedPeriod?.name ?? ""}
              mySummary={vm.mySummary}
              myScoreHistory={vm.myScoreHistory}
              myTopEntry={vm.myTopEntry}
              leaderboardEntries={vm.leaderboardEntries}
              leaderboardAnalytics={vm.leaderboardAnalytics}
              actionItems={vm.actionItems}
              errorMessage={vm.myError}
              spatial
            />

            {/* Panel 2: Score Tier Distribution */}
            <section
              className="ds-d2-glass flex flex-col gap-[0.7rem] px-4 py-[0.9rem]"
              aria-label="Phân bố xếp loại KPI"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-extrabold tracking-[-0.01em] text-primary">
                  Phân bố xếp loại
                </span>
                <span className="inline-flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-background-muted)_80%,transparent)] px-[7px] py-[1.5px] text-[11px] font-extrabold tabular-nums text-secondary">
                  {STATS_NUMBER_FORMATTER.format(vm.kpiSummary.scoreTotal)} phiếu
                </span>
              </div>

              {vm.statsBusy ? (
                <div className="flex flex-col gap-2" aria-busy="true">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} height={24} radius={2} index={i} />
                  ))}
                </div>
              ) : vm.statsRestricted ? (
                <p className="py-3 text-xs text-secondary">Bạn chưa có quyền xem phân bố xếp loại.</p>
              ) : vm.kpiSummary.scoreTotal === 0 ? (
                <p className="py-3 text-xs text-secondary">Chưa có dữ liệu xếp loại kỳ này.</p>
              ) : (
                <DashboardScoreTierBars tiers={vm.scoreTiers} progress={masterProgress} />
              )}
            </section>
          </div>

          {/* ─── CENTER HERO STAGE: TOP 1–2–3 PODIUM + FRAMELESS FLOATING 3D ROLLER ─── */}
          <section
            className="relative order-[-1] flex min-h-[310px] flex-col items-center justify-center gap-[1.05rem] px-3 pt-6 pb-2 min-[1221px]:order-none min-[1221px]:min-h-[460px]"
            aria-label="Bảng xếp hạng KPI"
          >
            <div
              className="pointer-events-none absolute top-3 left-2.5 hidden items-center gap-1.5 whitespace-nowrap text-[11.5px] text-secondary min-[1221px]:inline-flex"
              aria-hidden="true"
            >
              <span>
                {vm.myTopEntry ? "Vị trí của bạn:" : "Hồ sơ của bạn:"}
              </span>
              <strong className="font-extrabold tabular-nums text-primary">
                {vm.myTopEntry
                  ? `#${vm.myTopEntry.rank} / ${vm.leaderboardEntries.length}`
                  : `${vm.mySummary.total} phiếu`}
              </strong>
              <span className="inline-block h-px w-[38px] bg-[linear-gradient(90deg,var(--d2-callout-line),transparent)]" />
            </div>

            <div
              className="pointer-events-none absolute top-[24%] right-1.5 hidden items-center gap-1.5 whitespace-nowrap text-[11.5px] text-secondary min-[1221px]:inline-flex"
              aria-hidden="true"
            >
              <span className="inline-block h-px w-[38px] bg-[linear-gradient(270deg,var(--d2-callout-line),transparent)]" />
              <span>Đỉnh kỳ:</span>
              <strong className="font-extrabold tabular-nums text-primary">
                {formatScoreFixed(vm.leaderboardAnalytics.topScore * masterProgress)} đ
              </strong>
            </div>

            {!vm.statsRestricted && (vm.selectedCompanyId || (activeTab === "individual" && zeroScoreCount > 0)) ? (
              <div className="relative z-[4] flex max-w-full flex-wrap items-center justify-center gap-2">
                {vm.selectedCompanyId ? (
                  <ActiveFilterChips
                    chips={[
                      {
                        key: "company",
                        label: vm.companyOptions.find((company) => company.value === vm.selectedCompanyId)?.label ?? "Đơn vị",
                        onRemove: () => vm.onCompanyChange(""),
                      },
                    ]}
                  />
                ) : null}
                {activeTab === "individual" && zeroScoreCount > 0 ? (
                  <DashboardZeroScoreToggle checked={vm.hideZeroScores} count={zeroScoreCount} onToggle={vm.onToggleHideZero} />
                ) : null}
              </div>
            ) : null}
            {vm.leaderboardBusy ? (
              <div className="w-[min(460px,100%)]" aria-busy="true">
                <Skeleton height={220} radius={4} index={0} />
              </div>
            ) : vm.statsRestricted ? (
              <div className="ds-d2-glass flex max-w-[340px] flex-col items-center gap-[0.4rem] px-[1.8rem] py-[1.4rem] text-center">
                <Trophy className="h-6 w-6 text-accent" aria-hidden="true" />
                <p className="text-sm font-bold text-primary">Bảng xếp hạng KPI cần quyền thống kê</p>
                <p className="text-xs text-secondary">
                  Bạn vẫn theo dõi được phong độ và hành trình duyệt cá nhân ở hai cánh bên.
                </p>
              </div>
            ) : (
              <>
                {activeTab === "individual" ? (
                  podiumOrdered.length === 0 ? (
                    <div className="ds-d2-glass flex max-w-[340px] flex-col items-center gap-[0.4rem] px-[1.8rem] py-[1.4rem] text-center">
                      <Trophy className="h-6 w-6 text-accent" aria-hidden="true" />
                      <p className="text-sm font-bold text-primary">Chưa có dữ liệu Top 3 kỳ này</p>
                    </div>
                  ) : (
                    <div className={getD2PodiumGridClass(podiumOrdered.length)}>
                      {podiumOrdered.map(({ entry, tier, slot }) => (
                        <article
                          key={entry.key}
                          className="ds-d2-pedestal"
                          data-tier={tier}
                          data-slot={slot}
                          data-current-user={entry.isCurrentUser ? "true" : undefined}
                        >
                          <div className="relative mb-[0.45rem] flex flex-col items-center">
                            {tier === "gold" ? (
                              <span className="ds-d2-crown" aria-hidden="true">
                                <Crown className="h-5 w-5" />
                              </span>
                            ) : null}
                            <span className="ds-d2-crest-ring" data-tier={tier}>
                              {entry.initials}
                            </span>
                            <span className="ds-d2-crest-rank" data-tier={tier}>
                              #{entry.rank}
                            </span>
                          </div>

                          <div
                            className="m-0 max-w-full truncate text-[13.5px] font-extrabold leading-[1.25] text-primary"
                            title={entry.fullName}
                          >
                            {entry.fullName}
                          </div>

                          <div className="mt-[3px] flex items-center justify-center gap-[5px]">
                            <button
                              type="button"
                              className="cursor-pointer rounded-full border border-[var(--d2-glass-border)] bg-[var(--d2-glass-bg)] px-2 py-[1.5px] text-[11px] font-bold text-primary"
                              title={`Lọc theo ${entry.company.name}`}
                              onClick={() => vm.onToggleCompany(entry.company.id)}
                            >
                              {entry.company.code}
                            </button>
                            {entry.isCurrentUser ? (
                              <span className="rounded-full bg-[var(--d2-ember)] px-1.5 py-px text-[11px] font-extrabold text-[var(--color-on-dark)]">
                                Bạn
                              </span>
                            ) : null}
                          </div>

                          <div
                            className={`mt-1.5 font-black leading-none tracking-[-0.02em] tabular-nums [&>span]:ml-0.5 [&>span]:text-xs [&>span]:font-bold [&>span]:opacity-[0.88] ${
                              tier === "gold"
                                ? "text-[1.38rem] text-[var(--d2-gold-ink)]"
                                : "text-[1.15rem] text-primary"
                            }`}
                          >
                            {formatScoreFixed(entry.totalScore * masterProgress)}
                            <span>đ</span>
                          </div>

                          <div className="ds-d2-pedestal-pillar" data-tier={tier} aria-hidden="true">
                            <span>{entry.rank}</span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )
                ) : top3Companies.length === 0 ? (
                  <div className="ds-d2-glass flex max-w-[340px] flex-col items-center gap-[0.4rem] px-[1.8rem] py-[1.4rem] text-center">
                    <Trophy className="h-6 w-6 text-accent" aria-hidden="true" />
                    <p className="text-sm font-bold text-primary">Chưa có dữ liệu xếp hạng đơn vị</p>
                  </div>
                ) : (
                  <div className={getD2PodiumGridClass(top3Companies.length)}>
                    {(top3Companies.length === 3
                      ? [
                          { item: top3Companies[1], tier: "silver" as const, slot: "second" as const, rank: 2 },
                          { item: top3Companies[0], tier: "gold" as const, slot: "first" as const, rank: 1 },
                          { item: top3Companies[2], tier: "bronze" as const, slot: "third" as const, rank: 3 },
                        ]
                      : top3Companies.map((item, i) => ({
                          item,
                          tier: i === 0 ? ("gold" as const) : ("silver" as const),
                          slot: i === 0 ? ("first" as const) : ("second" as const),
                          rank: i + 1,
                        }))
                    ).map(({ item, tier, slot, rank }) => (
                      <article
                        key={item.company.id}
                        className="ds-d2-pedestal"
                        data-tier={tier}
                        data-slot={slot}
                      >
                        <div className="relative mb-[0.45rem] flex flex-col items-center">
                          {tier === "gold" ? (
                            <span className="ds-d2-crown" aria-hidden="true">
                              <Crown className="h-5 w-5" />
                            </span>
                          ) : null}
                          <span className="ds-d2-crest-ring" data-tier={tier}>
                            {item.company.code.slice(0, 4)}
                          </span>
                          <span className="ds-d2-crest-rank" data-tier={tier}>
                            #{rank}
                          </span>
                        </div>

                        <div
                          className="m-0 max-w-full truncate text-[13.5px] font-extrabold leading-[1.25] text-primary"
                          title={item.company.name}
                        >
                          {item.company.name}
                        </div>

                        <div className="mt-[3px] flex items-center justify-center gap-[5px]">
                          <span className="rounded-full border border-[var(--d2-glass-border)] bg-[var(--d2-glass-bg)] px-2 py-[1.5px] text-[11px] font-bold text-primary">
                            {item.doneCount}/{item.total} phiếu
                          </span>
                        </div>

                        <div
                          className={`mt-1.5 font-black leading-none tracking-[-0.02em] tabular-nums [&>span]:ml-0.5 [&>span]:text-xs [&>span]:font-bold [&>span]:opacity-[0.88] ${
                            tier === "gold"
                              ? "text-[1.38rem] text-[var(--d2-gold-ink)]"
                              : "text-[1.15rem] text-primary"
                          }`}
                        >
                          {Math.round(item.completionPct * masterProgress)}
                          <span>%</span>
                        </div>

                        <div className="ds-d2-pedestal-pillar" data-tier={tier} aria-hidden="true">
                          <span>{rank}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {/* Frameless 3D Vertical Roller directly under Podium, cards fade directly into horizon */}
                <Dashboard2VerticalRoller
                  activeTab={activeTab}
                  entries={restEntries}
                  companies={restCompanies}
                  avgScore={vm.leaderboardAnalytics.avgScore}
                  selectedCompanyId={vm.selectedCompanyId}
                  masterProgress={masterProgress}
                  onToggleCompany={vm.onToggleCompany}
                />
              </>
            )}

            {/* Compact Centered Motion Toggle (Nền động / Nền tĩnh) */}
            <div className="ds-d2-glass relative z-[4] mt-[0.45rem] inline-flex items-center gap-0.5 rounded-full p-[3px]">
              <AppToggleButton
                label={backdropMotion ? "Nền động" : "Nền tĩnh"}
                size="sm"
                isPressed={backdropMotion}
                onPressedChange={handleToggleBackdropMotion}
                icon={<Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                tooltip={
                  backdropMotion
                    ? "Đang bật hiệu ứng động nền (parallax, hạt sáng, vòng sóng click) — bấm để tắt"
                    : "Đang tắt hiệu ứng động nền — bấm để bật lại"
                }
              />
            </div>
          </section>

          {/* ─── RIGHT WING ─── */}
          <div className="grid min-w-0 grid-cols-1 gap-[0.85rem] min-[761px]:grid-cols-2 min-[1221px]:flex min-[1221px]:flex-col">
            {/* Panel 3: Clean Vertical Approval Timeline */}
            <section
              className="ds-d2-glass flex flex-col gap-[0.6rem] px-4 py-[0.9rem]"
              aria-label="Hành trình phê duyệt KPI"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate text-[13.5px] font-extrabold tracking-[-0.01em] text-primary">
                    Lộ trình duyệt
                  </span>
                  {vm.latestFlow ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--d2-glass-border)] bg-[color-mix(in_srgb,var(--color-background-muted)_65%,transparent)] py-[1.5px] pr-[7px] pl-1 text-[11px] font-extrabold tabular-nums text-secondary"
                      title={`Hoàn thành ${vm.latestFlow.completedSteps}/${vm.latestFlow.totalSteps} cấp duyệt`}
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                        <circle
                          cx="12"
                          cy="12"
                          r={flowRingR}
                          className="ds-dash-viz-track"
                          strokeWidth="2.8"
                          fill="none"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r={flowRingR}
                          className="ds-dash-flow-ring-fill"
                          strokeWidth="2.8"
                          fill="none"
                          strokeDasharray={flowRingCirc}
                          strokeDashoffset={flowRingOffset}
                          transform="rotate(-90 12 12)"
                        />
                      </svg>
                      <span>
                        {vm.latestFlow.completedSteps}/{vm.latestFlow.totalSteps}
                      </span>
                    </span>
                  ) : null}
                </div>
                {vm.latestFlow ? (
                  <Link
                    href={vm.latestFlow.href}
                    className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[var(--d2-ember-ink)] no-underline"
                  >
                    Mở phiếu
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              <DashboardApprovalTabs
                recentEvaluations={vm.mySummary.recent}
                selectedId={vm.latestFlow?.evaluationId}
                onSelectEval={vm.onSelectFlowEval}
              />
              {vm.myBusy || vm.flowBusy ? (
                <div className="flex flex-col gap-2" aria-busy="true">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} height={34} radius={3} index={i} />
                  ))}
                </div>
              ) : flowNodes.length === 0 ? (
                <p className="py-4 text-xs text-secondary">Chưa có phiếu KPI cá nhân.</p>
              ) : (
                <ol className="m-0 flex max-h-[212px] list-none flex-col overflow-y-auto p-0 pr-0.5">
                  {flowNodes.map((node, idx) => {
                    const hasNext = idx < flowNodes.length - 1;
                    const badgeText =
                      node.state === "done"
                        ? "Đã duyệt"
                        : node.state === "current"
                          ? "Đang duyệt"
                          : node.state === "rejected"
                            ? "Trả lại"
                            : "Chờ";
                    return (
                      <li
                        key={node.id}
                        className="ds-d2-tl-item"
                        data-state={node.state}
                      >
                        <div
                          className="relative flex w-5 shrink-0 flex-col items-center justify-center self-stretch"
                          aria-hidden="true"
                        >
                          <span className="ds-d2-tl-dot" data-state={node.state}>
                            {node.state === "done" ? (
                              <Check className="h-2.5 w-2.5 stroke-[2.7]" />
                            ) : node.state === "rejected" ? (
                              <AlertCircle className="h-2.5 w-2.5" />
                            ) : node.state === "current" ? (
                              <Clock className="h-2.5 w-2.5" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </span>
                          {hasNext ? (
                            <span
                              className={`absolute top-[calc(50%+10px)] -bottom-[14px] z-[1] w-[1.5px] ${
                                node.state === "done"
                                  ? "bg-[var(--ribbon-green-dot)]"
                                  : "bg-[color-mix(in_srgb,var(--color-border-emphasized)_65%,transparent)]"
                              }`}
                            />
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12px] font-bold leading-tight text-primary" title={node.actorName}>
                            {node.actorName}
                          </div>
                          <div className="truncate text-[11px] leading-tight text-secondary">
                            {node.roleLabel}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-[7px] py-[1.5px] text-[11px] font-bold ${D2_TL_TAG_STATE_CLASSES[node.state]}`}
                        >
                          {badgeText}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Panel 4: Architectural Big-Number Metrics */}
            <section
              className="ds-d2-glass flex flex-col gap-3 px-4 py-[0.9rem]"
              aria-label="Chỉ số tổng hợp kỳ KPI"
            >
              <div className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-baseline gap-2">
                <strong className="text-[1.55rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-primary">
                  {STATS_NUMBER_FORMATTER.format(
                    Math.round(
                      (vm.statsRestricted ? vm.mySummary.total : vm.kpiSummary.totalReviews) *
                        masterProgress,
                    ),
                  )}
                </strong>
                <span className="truncate text-[11.5px] font-semibold text-secondary">Hồ sơ kỳ</span>
                <span className="text-[11px] font-extrabold tabular-nums text-[var(--ribbon-blue-ink)]">
                  {vm.kpiSummary.activeCompanyCount || 1} ĐV
                </span>
              </div>

              <div className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-baseline gap-2">
                <strong className="text-[1.55rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-primary">
                  {Math.round(
                    (vm.statsRestricted
                      ? vm.mySummary.completionPct
                      : vm.kpiSummary.completedPct) * masterProgress,
                  )}
                  %
                </strong>
                <span className="truncate text-[11.5px] font-semibold text-secondary">Hoàn thành</span>
                <span className="text-[11px] font-extrabold tabular-nums text-[var(--ribbon-green-ink)]">
                  {vm.statsRestricted ? vm.mySummary.doneCount : vm.statusToneCounts.done} xong
                </span>
              </div>

              <div className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-baseline gap-2">
                <strong className="text-[1.55rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-primary">
                  {STATS_NUMBER_FORMATTER.format(Math.round(excellentCount * masterProgress))}
                </strong>
                <span className="truncate text-[11.5px] font-semibold text-secondary">Xuất sắc 1.0</span>
                <span className="text-[11px] font-extrabold tabular-nums text-[var(--d2-ember-ink)]">
                  {Math.round(excellentPct * masterProgress)}%
                </span>
              </div>

              {latestUnreadNoti ? (
                <Link
                  href="/notifications"
                  className="mt-[0.2rem] flex items-center gap-1.5 border-t border-[var(--d2-glass-border)] pt-[0.55rem] text-[11px] font-semibold text-secondary no-underline transition-colors duration-150 hover:text-primary [&>svg]:text-[var(--d2-ember)]"
                  title={latestUnreadNoti.message}
                  onClick={() => {
                    if (!latestUnreadNoti.isRead) vm.onMarkNotificationRead(latestUnreadNoti.id);
                  }}
                >
                  <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{latestUnreadNoti.message}</span>
                  {vm.unreadNotificationsCount > 0 ? (
                    <span className="ml-auto shrink-0 rounded-full bg-[var(--d2-ember)] px-1.5 py-px text-[10px] font-extrabold text-[var(--color-on-dark)]">
                      {vm.unreadNotificationsCount}
                    </span>
                  ) : null}
                </Link>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
