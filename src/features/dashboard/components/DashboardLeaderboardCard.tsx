"use client";

import React, { useMemo, useRef, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  Building2,
  Crown,
  Filter,
  Lock,
  RefreshCw,
  Search,
  Star,
  Trophy,
  X,
} from "lucide-react";
import { AppButton, AppIconButton } from "@/components/ds/Buttons";
import { CompanyChip, hashAvatarTone, TagBadge } from "@/components/ds/DomainBadges";
import { AppEmptyState } from "@/components/ds/Feedback";
import { AppSearchInput, AppSelect, type SelectOption } from "@/components/ds/FormControls";
import { STATS_NUMBER_FORMATTER } from "@/features/statistics/constants";
import type { LeaderboardAnalytics } from "@/features/statistics/types";
import {
  formatPercent,
  formatScoreFixed,
  normalizeSearchText,
} from "@/features/statistics/utils/formatters";
import { useAnimatedProgress } from "../hooks/useCountUp";
import { DashboardLeaderboardTabs, DashboardZeroScoreToggle } from "./DashboardLeaderboardControls";
import type {
  DashboardCompanyStanding,
  DashboardLeaderboardEntry,
  DashboardLeaderboardTab,
} from "../types";

interface DashboardLeaderboardCardProps {
  loading: boolean;
  updating: boolean;
  restricted: boolean;
  periodName: string;
  entries: DashboardLeaderboardEntry[];
  analytics: LeaderboardAnalytics;
  companyStandings: DashboardCompanyStanding[];
  companyOptions: SelectOption[];
  selectedCompanyId: string;
  hideZeroScores: boolean;
  onCompanyChange: (companyId: string) => void;
  onToggleHideZero: () => void;
  onSelectCompanyStanding: (companyId: number) => void;
}

type PodiumTier = "gold" | "silver" | "bronze";

interface PodiumSlot {
  entry: DashboardLeaderboardEntry;
  tier: PodiumTier;
  position: "first" | "second" | "third";
}

function buildPodiumSlots(entries: DashboardLeaderboardEntry[]): PodiumSlot[] {
  const top3 = entries.slice(0, 3);
  if (top3.length === 0) return [];
  if (top3.length === 1) {
    return [{ entry: top3[0], tier: "gold", position: "first" }];
  }
  if (top3.length === 2) {
    return [
      { entry: top3[1], tier: "silver", position: "second" },
      { entry: top3[0], tier: "gold", position: "first" },
    ];
  }
  return [
    { entry: top3[1], tier: "silver", position: "second" },
    { entry: top3[0], tier: "gold", position: "first" },
    { entry: top3[2], tier: "bronze", position: "third" },
  ];
}

function resolveMedalTone(index: number): PodiumTier | undefined {
  if (index === 0) return "gold";
  if (index === 1) return "silver";
  if (index === 2) return "bronze";
  return undefined;
}

const CONTENDER_RING_R = 17;
const CONTENDER_RING_CIRC = 2 * Math.PI * CONTENDER_RING_R;

export function DashboardLeaderboardCard({
  loading,
  updating,
  restricted,
  periodName,
  entries,
  analytics,
  companyStandings,
  companyOptions,
  selectedCompanyId,
  hideZeroScores,
  onCompanyChange,
  onToggleHideZero,
  onSelectCompanyStanding,
}: DashboardLeaderboardCardProps) {
  const [activeTab, setActiveTab] = useState<DashboardLeaderboardTab>("individual");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const zeroScoreCount = useMemo(
    () => entries.filter((item) => item.totalScore <= 0).length,
    [entries],
  );

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);

  const visibleEntries = useMemo(() => {
    return entries.filter((item) => {
      if (hideZeroScores && item.totalScore <= 0) return false;
      if (!normalizedQuery) return true;
      return item.searchText.includes(normalizedQuery);
    });
  }, [entries, hideZeroScores, normalizedQuery]);

  const visibleCompanies = useMemo(() => {
    if (!normalizedQuery) return companyStandings;
    return companyStandings.filter((item) => {
      const haystack = normalizeSearchText(`${item.company.name} ${item.company.code}`);
      return haystack.includes(normalizedQuery);
    });
  }, [companyStandings, normalizedQuery]);

  const isSearching = Boolean(normalizedQuery);
  const podiumSlots = useMemo(
    () => (isSearching ? [] : buildPodiumSlots(visibleEntries)),
    [isSearching, visibleEntries],
  );
  const restEntries = useMemo(
    () => (isSearching ? visibleEntries : visibleEntries.slice(3)),
    [isSearching, visibleEntries],
  );
  const allZeroScores = useMemo(
    () => visibleEntries.length > 0 && visibleEntries.every((item) => item.totalScore <= 0),
    [visibleEntries],
  );
  const topTieCount = useMemo(
    () => visibleEntries.filter((item) => item.rank === 1 && item.totalScore > 0).length,
    [visibleEntries],
  );

  const openSearch = () => {
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const closeSearch = () => {
    setSearchQuery("");
    setSearchOpen(false);
  };

  // Đồng bộ nhịp đếm điểm với thứ tự xuất hiện của ba vị trí.
  const podiumReplayKey = `${periodName}:${selectedCompanyId || "all"}:${hideZeroScores ? "nz" : "all"}:${visibleEntries.length}`;
  const podiumSecondProgress = useAnimatedProgress({
    active: !loading && !restricted && activeTab === "individual" && podiumSlots.length >= 2,
    durationMs: 520,
    delayMs: 150,
    replayKey: podiumReplayKey,
  });
  const podiumThirdProgress = useAnimatedProgress({
    active: !loading && !restricted && activeTab === "individual" && podiumSlots.length >= 3,
    durationMs: 520,
    delayMs: 215,
    replayKey: podiumReplayKey,
  });
  const podiumFirstProgress = useAnimatedProgress({
    active: !loading && !restricted && activeTab === "individual" && podiumSlots.length >= 1,
    durationMs: 560,
    delayMs: podiumSlots.length === 1 ? 120 : 290,
    replayKey: podiumReplayKey,
  });
  const rowsProgress = useAnimatedProgress({
    active: !loading && !restricted && activeTab === "individual" && restEntries.length > 0,
    durationMs: 540,
    delayMs: isSearching ? 80 : 420,
    replayKey: `${podiumReplayKey}:${normalizedQuery}`,
  });
  const companiesProgress = useAnimatedProgress({
    active: !loading && !restricted && activeTab === "company" && visibleCompanies.length > 0,
    durationMs: 640,
    delayMs: 80,
    replayKey: `${periodName}:${normalizedQuery}:${visibleCompanies.length}`,
  });

  const selectedCompanyLabel = useMemo(() => {
    if (!selectedCompanyId) return "";
    return companyOptions.find((opt) => opt.value === selectedCompanyId)?.label ?? "";
  }, [companyOptions, selectedCompanyId]);

  return (
    <section
      aria-label="Bảng xếp hạng KPI"
      className={`ds-dash-card flex min-w-0 flex-col gap-4 transition-opacity duration-150 ${
        updating ? "opacity-[0.78]" : ""
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--shell-wedge-mid)] text-[var(--shell-on-wedge)]"
            aria-hidden="true"
          >
            <Trophy className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-[var(--shell-sidebar-strong)]">
                Bảng xếp hạng KPI
              </h2>
              {!loading && activeTab === "individual" && topTieCount > 1 ? (
                <TagBadge label={`${topTieCount} đồng hạng #1`} tone="orange" />
              ) : null}
              {updating ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-secondary">
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Đang lọc…
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-secondary">
              {activeTab === "individual"
                ? entries.length > 0
                  ? `Top ${entries.length} nhân sự dẫn đầu điểm KPI trong kỳ`
                  : "Xếp hạng nhân sự xuất sắc theo điểm KPI"
                : companyStandings.length > 0
                  ? `So sánh tỷ lệ hoàn thành giữa ${companyStandings.length} đơn vị`
                  : "Xếp hạng tỷ lệ hoàn thành theo đơn vị"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DashboardLeaderboardTabs
            value={activeTab}
            onChange={setActiveTab}
          />

          {!restricted ? (
            <>
              {activeTab === "individual" && zeroScoreCount > 0 ? (
                <DashboardZeroScoreToggle checked={hideZeroScores} count={zeroScoreCount} onToggle={onToggleHideZero} />
              ) : null}
              {searchOpen || isSearching ? (
                <div
                  className="flex items-center gap-1"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") closeSearch();
                  }}
                >
                  <AppSearchInput
                    inputRef={searchInputRef}
                    label="Tìm kiếm trong bảng xếp hạng"
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={
                      activeTab === "individual" ? "Tìm tên, mã NV..." : "Tìm đơn vị..."
                    }
                    size="sm"
                    width={176}
                  />
                  <AppIconButton
                    label="Đóng tìm kiếm"
                    tooltip="Đóng tìm kiếm"
                    icon={<X className="h-3.5 w-3.5" />}
                    variant="ghost"
                    size="sm"
                    onClick={closeSearch}
                  />
                </div>
              ) : (
                <AppIconButton
                  label="Tìm nhanh trong bảng xếp hạng"
                  tooltip="Tìm nhanh trong bảng xếp hạng"
                  icon={<Search className="h-3.5 w-3.5" />}
                  variant="secondary"
                  size="sm"
                  onClick={openSearch}
                />
              )}

              {activeTab === "individual" ? (
                <div className="min-w-[152px] flex-[1_1_140px] min-[641px]:w-[184px] min-[641px]:flex-none">
                  <AppSelect
                    label="Lọc đơn vị"
                    isLabelHidden
                    size="sm"
                    placeholder="Tất cả đơn vị"
                    options={companyOptions}
                    value={selectedCompanyId}
                    onChange={onCompanyChange}
                    hasClear={Boolean(selectedCompanyId)}
                    hasSearch
                    isDisabled={loading && companyOptions.length <= 1}
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {/* Active company filter pill */}
      {activeTab === "individual" && selectedCompanyId && selectedCompanyLabel ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-secondary">
            <Filter className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">
              Đang lọc đơn vị: <strong className="font-semibold text-primary">{selectedCompanyLabel}</strong>
            </span>
          </span>
          <AppButton
            label="Xem toàn tập đoàn"
            variant="ghost"
            size="sm"
            icon={<X className="h-3 w-3" aria-hidden="true" />}
            onClick={() => onCompanyChange("")}
          />
        </div>
      ) : null}

      {/* Restricted state */}
      {restricted ? (
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-[var(--color-border-emphasized)] bg-muted p-4">
          <span
            className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] border border-border bg-surface text-secondary"
            aria-hidden="true"
          >
            <Lock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-primary">
              Bảng xếp hạng toàn tập đoàn đang giới hạn quyền xem
            </div>
            <p className="mt-1 text-xs leading-relaxed text-secondary">
              Tài khoản hiện tại chưa được cấp quyền đọc dữ liệu thống kê tổng hợp. Bạn vẫn có thể
              theo dõi và thao tác trực tiếp hồ sơ KPI cá nhân ở cột bên phải.
            </p>
          </div>
        </div>
      ) : loading ? (
        /* Loading skeleton */
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Đang tải bảng xếp hạng">
          <div className="grid grid-cols-1 items-end gap-6 pt-3 min-[641px]:grid-cols-3 min-[641px]:gap-3 min-[641px]:pt-[1.35rem]">
            <Skeleton height={154} radius={4} index={0} />
            <Skeleton height={182} radius={4} index={1} />
            <Skeleton height={144} radius={4} index={2} />
          </div>
          <div className="flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} height={48} radius={3} index={idx + 3} />
            ))}
          </div>
        </div>
      ) : activeTab === "individual" ? (
        visibleEntries.length === 0 ? (
          <AppEmptyState
            title={
              isSearching
                ? "Không tìm thấy nhân sự phù hợp"
                : hideZeroScores && entries.length > 0
                  ? "Chưa có hồ sơ nào lớn hơn 0 điểm"
                  : "Chưa có dữ liệu bảng xếp hạng"
            }
            description={
              isSearching
                ? `Không có kết quả nào khớp với "${searchQuery.trim()}".`
                : hideZeroScores && entries.length > 0
                  ? `Tất cả ${entries.length} hồ sơ hiện tại đang ở mức 0.00 điểm.`
                  : selectedCompanyId
                    ? "Đơn vị này chưa có hồ sơ KPI nào được ghi nhận trong kỳ đang chọn."
                    : "Kỳ đánh giá hiện tại chưa có dữ liệu điểm KPI."
            }
            icon={<Trophy className="h-5 w-5" />}
            actions={
              isSearching ? (
                <AppButton
                  label="Xóa từ khóa"
                  variant="secondary"
                  size="sm"
                  onClick={closeSearch}
                />
              ) : hideZeroScores && entries.length > 0 ? (
                <AppButton
                  label="Hiện lại cả hồ sơ 0 điểm"
                  variant="secondary"
                  size="sm"
                  onClick={onToggleHideZero}
                />
              ) : selectedCompanyId ? (
                <AppButton
                  label="Xem tất cả đơn vị"
                  variant="secondary"
                  size="sm"
                  onClick={() => onCompanyChange("")}
                />
              ) : undefined
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Subtle info strip when period is newly opened */}
            {allZeroScores ? (
              <div className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-secondary">
                Kỳ đánh giá đang mở — bảng điểm sẽ tự động cập nhật ngay khi các phiếu đánh giá được
                chấm và phê duyệt.
              </div>
            ) : null}

            {/* Top 1-2-3 Podium Showcase (hidden while searching so matched rows show cleanly) */}
            {podiumSlots.length > 0 ? (
              <div
                key={`podium-${periodName}-${selectedCompanyId || "all"}-${hideZeroScores ? "nz" : "all"}`}
                className="flex flex-col gap-2.5"
              >
                <div
                  className={`grid grid-cols-1 items-end gap-3 pt-2 min-[641px]:pt-9 ${
                    podiumSlots.length === 1
                      ? "min-[641px]:grid-cols-[minmax(0,320px)] min-[641px]:justify-center"
                      : podiumSlots.length === 2
                        ? "min-[641px]:grid-cols-[repeat(2,minmax(0,280px))] min-[641px]:justify-center"
                        : "min-[641px]:grid-cols-3"
                  }`}
                >
                  {podiumSlots.map((slot) => {
                    const { entry, tier, position } = slot;
                    return (
                      <article
                        key={entry.key}
                        className="ds-dash-podium-card ds-dash-podium-enter"
                        data-tier={tier}
                        data-position={position}
                        data-current-user={entry.isCurrentUser ? "true" : undefined}
                        style={
                          podiumSlots.length === 1 && position === "first"
                            ? { animationDelay: "90ms" }
                            : undefined
                        }
                      >
                        <div className="relative z-[2] flex shrink-0 flex-col items-center min-[641px]:-mt-12 min-[641px]:mb-2">
                          {tier === "gold" ? (
                            <span className="ds-dash-podium-crown" aria-hidden="true">
                              <Crown className="h-4 w-4" />
                            </span>
                          ) : null}
                          <span className="ds-dash-podium-avatar" data-tier={tier} aria-hidden="true">
                            {entry.initials}
                          </span>
                          <span className="ds-dash-podium-rank-dot" data-tier={tier}>
                            #{entry.rank}
                          </span>
                        </div>

                        <div className="relative z-[1] w-full min-w-0 max-[640px]:grid max-[640px]:grid-cols-[1fr_auto] max-[640px]:items-center max-[640px]:gap-x-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5 min-[641px]:justify-center">
                            <h3
                              className="text-sm font-bold text-inherit wrap-anywhere min-[641px]:text-base"
                              title={entry.fullName}
                            >
                              {entry.fullName}
                            </h3>
                            {entry.isCurrentUser ? <TagBadge label="Bạn" tone="blue" /> : null}
                          </div>

                          {entry.systemCode ? (
                            <div className="text-xs font-medium tabular-nums opacity-80">
                              {entry.systemCode}
                            </div>
                          ) : null}

                          <div className="mt-1.5 flex items-center min-[641px]:justify-center">
                            <button
                              type="button"
                              className="inline-flex max-w-full cursor-pointer items-center rounded-full border border-[color-mix(in_srgb,var(--color-border)_80%,transparent)] bg-[color-mix(in_srgb,var(--color-background-surface)_82%,transparent)] px-2 py-[2px] transition-colors duration-150 hover:border-[var(--color-accent)] hover:bg-surface"
                              title={`Lọc theo ${entry.company.name}`}
                              onClick={() => onCompanyChange(String(entry.company.id))}
                            >
                              <CompanyChip
                                companyCode={entry.company.code}
                                companyName={entry.company.name}
                                size="sm"
                              />
                            </button>
                          </div>

                          <div className="flex items-center justify-center max-[640px]:col-start-2 max-[640px]:row-span-3 max-[640px]:row-start-1 min-[641px]:mt-2">
                            <span className="ds-dash-podium-score" data-tier={tier}>
                              {formatScoreFixed(
                                entry.totalScore *
                                  (position === "first"
                                    ? podiumFirstProgress
                                    : position === "second"
                                      ? podiumSecondProgress
                                      : podiumThirdProgress),
                              )}
                              <span className="ml-1 text-xs font-semibold opacity-80">đ</span>
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Compact summary bar beneath podium */}
                {!allZeroScores ? (
                  <div className="flex flex-wrap items-center justify-end gap-[0.45rem] text-[11px] tabular-nums text-secondary">
                    <span>
                      Đỉnh <strong className="text-primary">{formatScoreFixed(analytics.topScore)}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      TB Top {entries.length}{" "}
                      <strong className="text-primary">{formatScoreFixed(analytics.avgScore)}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Biên độ <strong className="text-primary">{analytics.spread.toFixed(2)} đ</strong>
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Ranked Contender Tile Grid (#4 -> #10, or all search matches) */}
            {restEntries.length > 0 ? (
              <div
                key={`list-${periodName}-${selectedCompanyId || "all"}-${hideZeroScores ? "nz" : "all"}-${normalizedQuery}`}
                className="flex flex-col gap-[0.65rem] border-t border-[color-mix(in_srgb,var(--color-border)_62%,transparent)] pt-[0.8rem]"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold tracking-[0.01em] text-secondary">
                  <span>
                    {isSearching
                      ? `Kết quả phù hợp (${restEntries.length})`
                      : `Nhóm bám đuổi · Hạng tiếp theo (${restEntries.length})`}
                  </span>
                  {!allZeroScores && !isSearching ? (
                    <span className="tabular-nums">
                      Mốc TB: <strong className="text-primary">{formatScoreFixed(analytics.avgScore)} đ</strong>
                    </span>
                  ) : null}
                </div>

                <div
                  className="grid grid-cols-1 gap-x-[0.9rem] gap-y-1 min-[721px]:grid-cols-2"
                  role="list"
                  aria-label="Danh sách xếp hạng tiếp theo"
                >
                  {restEntries.map((emp, rowIdx) => {
                    const barPct = Math.max(0, Math.min(100, emp.totalScore));
                    const hasScore = emp.totalScore > 0;
                    const aboveAvg = hasScore && emp.totalScore >= analytics.avgScore;
                    const isOddLast =
                      restEntries.length % 2 === 1 && rowIdx === restEntries.length - 1;
                    const baseDelay = isSearching ? 40 : 380;
                    const rowDelay = `${baseDelay + rowIdx * 45}ms`;
                    const ringOffset =
                      CONTENDER_RING_CIRC * (1 - (barPct / 100) * rowsProgress);
                    const avatarTone = hashAvatarTone(emp.key || emp.fullName);

                    return (
                      <article
                        key={emp.key}
                        role="listitem"
                        className="ds-dash-contender-card ds-dash-row-enter"
                        data-current-user={emp.isCurrentUser ? "true" : undefined}
                        data-scored={hasScore ? "true" : "false"}
                        data-above-avg={aboveAvg ? "true" : "false"}
                        data-span-full={isOddLast ? "true" : undefined}
                        style={{ animationDelay: rowDelay }}
                      >
                        {/* Rank + Avatar + Identity */}
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className="ds-dash-contender-rank"
                            data-scored={hasScore ? "true" : "false"}
                            data-current-user={emp.isCurrentUser ? "true" : undefined}
                          >
                            {emp.isTied ? `=${emp.rank}` : `#${emp.rank}`}
                          </span>

                          <span
                            className="ds-avatar-grad h-[34px] w-[34px] text-[11.5px] font-extrabold tracking-[0.02em]"
                            data-tone={avatarTone}
                            aria-hidden="true"
                          >
                            {emp.initials}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span
                                className="text-[13px] font-bold text-primary wrap-anywhere"
                                title={emp.fullName}
                              >
                                {emp.fullName}
                              </span>
                              {emp.isCurrentUser ? (
                                <span className="inline-flex shrink-0 items-center gap-[3px] rounded-full border border-[var(--ribbon-blue-border)] bg-[var(--ribbon-blue-bg)] px-[7px] py-[2px] text-[11px] font-bold text-[var(--ribbon-blue-ink)]">
                                  <Star className="h-2.5 w-2.5" aria-hidden="true" />
                                  Bạn
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1.5">
                              {emp.systemCode ? (
                                <span className="truncate text-[11px] font-medium tabular-nums text-secondary">
                                  {emp.systemCode}
                                </span>
                              ) : null}
                              <button
                                type="button"
                                className="inline-flex shrink-0 cursor-pointer items-center rounded-md border border-[color-mix(in_srgb,var(--color-border)_78%,transparent)] bg-surface px-1.5 py-px transition-colors duration-150 hover:border-[var(--color-accent)] hover:bg-muted"
                                title={`Lọc theo ${emp.company.name}`}
                                onClick={() => onCompanyChange(String(emp.company.id))}
                              >
                                <CompanyChip
                                  companyCode={emp.company.code}
                                  companyName={emp.company.name}
                                  size="sm"
                                />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Right: Score + Mini Radial Progress Ring */}
                        <div className="flex shrink-0 items-center gap-2">
                          <div className="flex flex-col items-end leading-tight">
                            <span
                              className={`text-[13.5px] font-extrabold tabular-nums ${
                                hasScore ? "text-primary" : "text-secondary"
                              }`}
                            >
                              {formatScoreFixed(emp.totalScore * rowsProgress)}
                            </span>
                            <span
                              className={`mt-0.5 whitespace-nowrap text-[11.5px] tabular-nums ${
                                aboveAvg
                                  ? "font-bold text-[var(--ribbon-green-ink)]"
                                  : hasScore
                                    ? "font-bold text-secondary"
                                    : "font-semibold text-secondary"
                              }`}
                            >
                              {!hasScore
                                ? "Chưa chấm"
                                : aboveAvg
                                  ? "Trên TB"
                                  : emp.deltaFromLeader < -0.005
                                    ? `${emp.deltaFromLeader.toFixed(1)} đ`
                                    : "Đỉnh"}
                            </span>
                          </div>

                          <div
                            className="relative h-[42px] w-[42px] shrink-0"
                            role="progressbar"
                            aria-label={`Điểm KPI ${emp.fullName}: ${formatScoreFixed(emp.totalScore)}`}
                            aria-valuenow={Math.round(barPct)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <svg viewBox="0 0 42 42" className="h-[42px] w-[42px]" aria-hidden="true">
                              <circle
                                cx="21"
                                cy="21"
                                r={CONTENDER_RING_R}
                                className="ds-dash-viz-track"
                                strokeWidth="3.2"
                                fill="none"
                              />
                              {hasScore ? (
                                <circle
                                  cx="21"
                                  cy="21"
                                  r={CONTENDER_RING_R}
                                  className="ds-dash-contender-ring-fill"
                                  data-above-avg={aboveAvg ? "true" : "false"}
                                  strokeWidth="3.2"
                                  fill="none"
                                  strokeDasharray={CONTENDER_RING_CIRC}
                                  strokeDashoffset={ringOffset}
                                  transform="rotate(-90 21 21)"
                                />
                              ) : null}
                            </svg>
                            <span
                              className={`pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums ${
                                hasScore ? "text-primary" : "text-secondary"
                              }`}
                            >
                              {Math.round(barPct * rowsProgress)}%
                            </span>
                          </div>
                        </div>

                        {/* Subtle bottom edge hairline fill (only for scored entries) */}
                        {hasScore ? (
                          <span
                            className="ds-dash-contender-edge"
                            data-above-avg={aboveAvg ? "true" : "false"}
                            style={{
                              width: `${barPct}%`,
                              transform: `scaleX(${rowsProgress})`,
                            }}
                            aria-hidden="true"
                          />
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : /* Tab: Công ty */ visibleCompanies.length === 0 ? (
        <AppEmptyState
          title={isSearching ? "Không tìm thấy đơn vị phù hợp" : "Chưa có dữ liệu đơn vị"}
          description={
            isSearching
              ? `Không có đơn vị nào khớp với "${searchQuery.trim()}".`
              : "Kỳ đánh giá này chưa có thống kê tiến độ theo công ty."
          }
          icon={<Building2 className="h-5 w-5" />}
          actions={
            isSearching ? (
              <AppButton label="Xóa từ khóa" variant="secondary" size="sm" onClick={closeSearch} />
            ) : undefined
          }
        />
      ) : (
        <div
          key={`co-list-${normalizedQuery}`}
          className="flex flex-col border-t border-border"
          aria-label="Bảng xếp hạng đơn vị"
        >
          <div className="ds-dash-co-head" aria-hidden="true">
            <span>#</span>
            <span>Đơn vị thành viên</span>
            <span>Hoàn thành</span>
            <span>Tiến độ</span>
            <span className="text-right">Tỷ lệ</span>
          </div>

          {visibleCompanies.slice(0, 10).map((item, idx) => {
            const medal = resolveMedalTone(idx);
            const isSelected = String(item.company.id) === selectedCompanyId;
            return (
              <button
                key={item.company.id}
                type="button"
                aria-pressed={isSelected}
                className="ds-dash-co-row ds-dash-row-enter"
                data-selected={isSelected ? "true" : undefined}
                style={{ animationDelay: `${idx * 40}ms` }}
                onClick={() => {
                  onSelectCompanyStanding(item.company.id);
                  setActiveTab("individual");
                }}
              >
                <div className="flex items-center justify-center">
                  {medal ? (
                    <span
                      className={`inline-flex h-6 min-w-8 items-center justify-center rounded-full border px-[7px] text-xs font-extrabold tabular-nums ${
                        medal === "gold"
                          ? "border-[var(--podium-gold-border)] bg-[var(--podium-gold-bg)] text-[var(--podium-gold-ink)]"
                          : medal === "silver"
                            ? "border-[var(--podium-silver-border)] bg-[var(--podium-silver-bg)] text-[var(--podium-silver-ink)]"
                            : "border-[var(--podium-bronze-border)] bg-[var(--podium-bronze-bg)] text-[var(--podium-bronze-ink)]"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                  ) : (
                    <span className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-[7px] bg-muted px-[5px] text-xs font-bold tabular-nums text-secondary">
                      {idx + 1}
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 items-center gap-2 text-left">
                  <CompanyChip
                    companyCode={item.company.code}
                    companyName={item.company.name}
                    size="sm"
                  />
                  <span className="text-xs text-secondary wrap-anywhere" title={item.company.name}>
                    {item.company.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs tabular-nums text-secondary">
                  <strong className="font-semibold text-primary">
                    {STATS_NUMBER_FORMATTER.format(item.doneCount)}
                  </strong>
                  <span>/ {STATS_NUMBER_FORMATTER.format(item.total)}</span>
                  {item.excellentCount > 0 ? (
                    <TagBadge label={`${item.excellentCount} XS`} tone="green" />
                  ) : null}
                </div>

                <div className="flex min-w-0 items-center gap-2">
                  <div className="relative h-1.5 flex-1 overflow-visible rounded-full bg-muted">
                    <span
                      className="ds-dash-lb-fill"
                      data-above-avg={item.completionPct >= 75 ? "true" : "false"}
                      style={{
                        width: `${Math.min(100, Math.max(0, item.completionPct))}%`,
                        transform: `scaleX(${companiesProgress})`,
                        transformOrigin: "left center",
                      }}
                    />
                  </div>
                </div>

                <div className="text-right text-sm font-bold tabular-nums text-primary">
                  {formatPercent(item.completionPct * companiesProgress)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
