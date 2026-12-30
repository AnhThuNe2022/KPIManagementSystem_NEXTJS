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

        <DashboardTopBar data={vm} mode="spatial" />
        {/* ═══ 3-COLUMN SPATIAL COCKPIT (LEFT WING · CENTER HERO PODIUM + FLOATING 3D ROLLER · RIGHT WING) ═══ */}
        <div className="relative z-[3] my-auto grid grid-cols-1 items-stretch gap-4 min-[1221px]:grid-cols-[clamp(296px,23.5vw,336px)_minmax(0,1fr)_clamp(296px,23.5vw,336px)]">
          {/* ─── LEFT WING ─── */}
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[761px]:grid-cols-2 min-[1221px]:flex min-[1221px]:flex-col">
            {/* Panel 0: Leaderboard Mode Switch + Compact Telemetry (balances Left & Right wings) */}
            {!vm.statsRestricted ? (
              <section
                className="ds-d2-glass flex flex-col gap-2.5 px-3.5 py-3 min-[761px]:col-span-2 min-[1221px]:col-span-1"
                aria-label="Chế độ bảng xếp hạng và thông số kỳ"
              >
                <DashboardLeaderboardTabs
                  value={activeTab}
                  onChange={setActiveTab}
                  variant="spatial"
                />
                <div className="grid grid-cols-2 divide-x divide-[var(--d2-glass-border)] pt-0.5 text-xs">
                  <div className="flex min-w-0 items-baseline justify-between gap-1.5 pr-2.5">
                    <span className="truncate text-secondary">
                      {vm.myTopEntry ? "Vị trí" : "Hồ sơ"}
                    </span>
                    <strong className="shrink-0 font-extrabold tabular-nums text-primary">
                      {vm.myTopEntry
                        ? `#${vm.myTopEntry.rank}/${vm.leaderboardEntries.length}`
                        : `${vm.mySummary.total} phiếu`}
                    </strong>
                  </div>
                  <div className="flex min-w-0 items-baseline justify-between gap-1.5 pl-2.5">
                    <span className="truncate text-secondary">Đỉnh kỳ</span>
                    <strong className="shrink-0 font-extrabold tabular-nums text-[var(--d2-gold-ink)]">
                      {formatScoreFixed(vm.leaderboardAnalytics.topScore * masterProgress)} đ
                    </strong>
                  </div>
                </div>
              </section>
            ) : null}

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
              className="ds-d2-glass flex flex-1 flex-col gap-[0.7rem] px-4 py-[0.9rem]"
              aria-label="Phân bố xếp loại KPI"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-[0.9375rem] font-extrabold tracking-[-0.01em] text-primary">
                  Phân bố xếp loại
                </h2>
                <span className="inline-flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-background-muted)_80%,transparent)] px-[7px] py-[1.5px] text-xs font-extrabold tabular-nums text-secondary">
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
              ) : vm.kpiSummary.scoreTotal === 0 || vm.scoreTiers.length === 0 ? (
                <p className="py-3 text-xs text-secondary">Chưa có dữ liệu xếp loại kỳ này.</p>
              ) : (
                <div className="flex flex-col">
                  <DashboardScoreTierBars tiers={vm.scoreTiers} progress={masterProgress} />
                </div>
              )}
            </section>
          </div>

          {/* ─── CENTER HERO STAGE: TOP 1–2–3 PODIUM + FRAMELESS FLOATING 3D ROLLER ─── */}
          <section
            className="relative order-[-1] flex min-h-[310px] flex-col items-center justify-center gap-[1.05rem] px-3 pt-2 pb-1 min-[1221px]:order-none min-[1221px]:min-h-[460px]"
            aria-label="Bảng xếp hạng KPI"
          >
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
                            className="m-0 max-w-full truncate text-sm font-extrabold leading-[1.25] text-primary"
                            title={entry.fullName}
                          >
                            {entry.fullName}
                          </div>

                          <div className="mt-[3px] flex items-center justify-center gap-[5px]">
                            <button
                              type="button"
                              className="cursor-pointer rounded-full border border-[var(--d2-glass-border)] bg-[var(--d2-glass-bg)] px-2 py-[1.5px] text-xs font-bold text-primary"
                              title={`Lọc theo ${entry.company.name}`}
                              onClick={() => vm.onToggleCompany(entry.company.id)}
                            >
                              {entry.company.code}
                            </button>
                            {entry.isCurrentUser ? (
                              <span className="rounded-full bg-[var(--d2-ember)] px-1.5 py-px text-xs font-extrabold text-[var(--color-on-dark)]">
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
                          className="m-0 max-w-full truncate text-sm font-extrabold leading-[1.25] text-primary"
                          title={item.company.name}
                        >
                          {item.company.name}
                        </div>

                        <div className="mt-[3px] flex items-center justify-center gap-[5px]">
                          <span className="rounded-full border border-[var(--d2-glass-border)] bg-[var(--d2-glass-bg)] px-2 py-[1.5px] text-xs font-bold text-primary">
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

              {/* Bottom Stage Utility Bar: Zero-Score Toggle + Active Company Chip + Motion Toggle */}
              <div className="relative z-[4] mt-0.5 flex max-w-full flex-wrap items-center justify-center gap-2">
                {!vm.statsRestricted && vm.selectedCompanyId ? (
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
                {!vm.statsRestricted && activeTab === "individual" && zeroScoreCount > 0 ? (
                  <DashboardZeroScoreToggle
                    checked={vm.hideZeroScores}
                    count={zeroScoreCount}
                    onToggle={vm.onToggleHideZero}
                    variant="spatial"
                  />
                ) : null}
                <button
                  type="button"
                  aria-pressed={backdropMotion}
                  onClick={handleToggleBackdropMotion}
                  data-active={backdropMotion ? "true" : "false"}
                  title={
                    backdropMotion
                      ? "Đang bật hiệu ứng động nền (parallax, hạt sáng, vòng sóng click) — bấm để tắt"
                      : "Đang tắt hiệu ứng động nền — bấm để bật lại"
                  }
                  className="ds-d2-glass ds-interactive inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold leading-none text-secondary hover:border-[color-mix(in_srgb,var(--d2-ember)_52%,var(--d2-glass-border))] hover:bg-[var(--d2-glass-bg-hover)] hover:text-primary active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[active=true]:border-[color-mix(in_srgb,var(--d2-ember)_44%,var(--d2-glass-border))] data-[active=true]:text-primary"
                >
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 transition-colors duration-150 ${
                      backdropMotion ? "text-[var(--d2-ember-ink)]" : "text-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{backdropMotion ? "Nền động" : "Nền tĩnh"}</span>
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-150 ${
                      backdropMotion
                        ? "bg-[var(--d2-ember)]"
                        : "bg-[color-mix(in_srgb,var(--color-text-secondary)_45%,transparent)]"
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>
          </section>

          {/* ─── RIGHT WING ─── */}
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[761px]:grid-cols-2 min-[1221px]:flex min-[1221px]:flex-col">
            {/* Panel 3: Clean Vertical Approval Timeline */}
            <section
              className="ds-d2-glass flex flex-col gap-2.5 px-4 py-[0.9rem]"
              aria-label="Hành trình phê duyệt KPI"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <h2 className="m-0 truncate text-[0.9375rem] font-extrabold tracking-[-0.01em] text-primary">
                    Lộ trình duyệt
                  </h2>
                  {vm.latestFlow ? (
                    <span
                      className="inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full border border-[var(--d2-glass-border)] bg-[color-mix(in_srgb,var(--color-background-muted)_78%,transparent)] pr-2 pl-1 text-xs font-extrabold tabular-nums text-primary"
                      title={`Hoàn thành ${vm.latestFlow.completedSteps}/${vm.latestFlow.totalSteps} cấp duyệt`}
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                        <circle
                          cx="12"
                          cy="12"
                          r={flowRingR}
                          className="stroke-[color-mix(in_srgb,var(--color-text-secondary)_34%,transparent)]"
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
                    className="group inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-[var(--d2-ember-ink)] no-underline transition-opacity duration-150 hover:opacity-80"
                  >
                    <span>Mở phiếu</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[1px] group-hover:-translate-y-[1px]"
                      aria-hidden="true"
                    />
                  </Link>
                ) : null}
              </div>

              <DashboardApprovalTabs
                recentEvaluations={vm.mySummary.recent}
                selectedId={vm.latestFlow?.evaluationId}
                onSelectEval={vm.onSelectFlowEval}
                variant="spatial"
              />

              {vm.latestFlow ? (
                <p
                  className="m-0 truncate text-xs font-medium text-secondary"
                  title={
                    vm.latestFlow.period && vm.latestFlow.period !== vm.latestFlow.title
                      ? `${vm.latestFlow.period} · ${vm.latestFlow.title}`
                      : vm.latestFlow.title
                  }
                >
                  {vm.latestFlow.period && vm.latestFlow.period !== vm.latestFlow.title
                    ? vm.latestFlow.period
                    : vm.latestFlow.title}
                </p>
              ) : null}

              {vm.myBusy || vm.flowBusy ? (
                <div className="flex flex-col gap-2" aria-busy="true">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} height={36} radius={3} index={i} />
                  ))}
                </div>
              ) : flowNodes.length === 0 ? (
                <p className="py-4 text-xs text-secondary">Chưa có phiếu KPI cá nhân.</p>
              ) : (
                <ol className="m-0 flex max-h-[212px] list-none flex-col gap-1.5 overflow-y-auto p-0 pr-0.5">
                  {flowNodes.map((node, idx) => {
                    const hasPrev = idx > 0;
                    const hasNext = idx < flowNodes.length - 1;
                    const prevDone = hasPrev && flowNodes[idx - 1]?.state === "done";
                    const badgeText =
                      node.state === "done"
                        ? "Đã duyệt"
                        : node.state === "current"
                          ? "Đang duyệt"
                          : node.state === "rejected"
                            ? "Trả lại"
                            : "Chờ";
                    return (
                      <li key={node.id} className="relative flex items-stretch gap-2">
                        <div
                          className="relative flex w-[22px] shrink-0 items-center justify-center self-stretch"
                          aria-hidden="true"
                        >
                          {hasPrev ? (
                            <span
                              className={`absolute -top-[3px] bottom-[calc(50%+11px)] z-[1] w-[1.5px] ${
                                prevDone
                                  ? "bg-[var(--ribbon-green-dot)]"
                                  : "bg-[color-mix(in_srgb,var(--color-border-emphasized)_65%,transparent)]"
                              }`}
                            />
                          ) : null}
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
                              className={`absolute top-[calc(50%+11px)] -bottom-[3px] z-[1] w-[1.5px] ${
                                node.state === "done"
                                  ? "bg-[var(--ribbon-green-dot)]"
                                  : "bg-[color-mix(in_srgb,var(--color-border-emphasized)_65%,transparent)]"
                              }`}
                            />
                          ) : null}
                        </div>

                        <div className="ds-d2-tl-card" data-state={node.state}>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold leading-snug text-primary" title={node.actorName}>
                              {node.actorName}
                            </div>
                            <div className="truncate text-xs leading-snug text-secondary">
                              {node.roleLabel}
                            </div>
                          </div>

                          <span
                            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-[2px] text-xs font-bold ${D2_TL_TAG_STATE_CLASSES[node.state]}`}
                          >
                            {badgeText}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Panel 4: Architectural Big-Number Metrics */}
            <section
              className="ds-d2-glass flex flex-1 flex-col gap-3 px-4 py-[0.9rem]"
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
                <span className="truncate text-xs font-semibold text-secondary">Hồ sơ kỳ</span>
                <span className="text-xs font-extrabold tabular-nums text-[var(--ribbon-blue-ink)]">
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
                <span className="truncate text-xs font-semibold text-secondary">Hoàn thành</span>
                <span className="text-xs font-extrabold tabular-nums text-[var(--ribbon-green-ink)]">
                  {vm.statsRestricted ? vm.mySummary.doneCount : vm.statusToneCounts.done} xong
                </span>
              </div>

              <div className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-baseline gap-2">
                <strong className="text-[1.55rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-primary">
                  {STATS_NUMBER_FORMATTER.format(Math.round(excellentCount * masterProgress))}
                </strong>
                <span className="truncate text-xs font-semibold text-secondary">Xuất sắc 1.0</span>
                <span className="text-xs font-extrabold tabular-nums text-[var(--d2-ember-ink)]">
                  {Math.round(excellentPct * masterProgress)}%
                </span>
              </div>

              {latestUnreadNoti ? (
                <Link
                  href="/notifications"
                  className="mt-auto flex items-center gap-1.5 border-t border-[var(--d2-glass-border)] pt-[0.55rem] text-xs font-semibold text-secondary no-underline transition-colors duration-150 hover:text-primary [&>svg]:text-[var(--d2-ember)]"
                  title={latestUnreadNoti.message}
                  onClick={() => {
                    if (!latestUnreadNoti.isRead) vm.onMarkNotificationRead(latestUnreadNoti.id);
                  }}
                >
                  <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{latestUnreadNoti.message}</span>
                  {vm.unreadNotificationsCount > 0 ? (
                    <span className="ml-auto shrink-0 rounded-full bg-[var(--d2-ember)] px-1.5 py-px text-xs font-extrabold leading-tight text-[var(--color-on-dark)]">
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
