"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { RefreshCw, Search, Trophy, X } from "lucide-react";
import {
  AppIconButton,
  AppSearchInput,
  CompanyChip,
  DragScrollArea,
  TagBadge,
  UserIdentityCell,
} from "@/components/ds";
import type { RankedTopEmployee } from "../types";
import { computeLeaderboardAnalytics } from "../utils/analytics";
import {
  formatDeltaScore,
  formatPercent,
  formatScoreFixed,
  normalizeSearchText,
} from "../utils/formatters";

interface TopEmployeeLeaderboardProps {
  loading: boolean;
  updating: boolean;
  employees: RankedTopEmployee[];
  selectedCompanyCount: number;
  companyColorMap: Map<number, string>;
  resetKey: string;
}

export function TopEmployeeLeaderboard({
  loading,
  updating,
  employees,
  selectedCompanyCount,
  companyColorMap,
  resetKey,
}: TopEmployeeLeaderboardProps) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [hoveredCompanyId, setHoveredCompanyId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedCompanyId(null);
    setHoveredCompanyId(null);
    setSearchOpen(false);
    setSearchQuery("");
  }, [resetKey]);

  const analytics = useMemo(
    () => computeLeaderboardAnalytics(employees, companyColorMap),
    [companyColorMap, employees],
  );

  const shareColorByCompanyId = useMemo(
    () => new Map(analytics.companyShares.map((s) => [s.company.id, s.color])),
    [analytics.companyShares],
  );

  const topTieCount = useMemo(
    () => employees.filter((e) => e.rank === 1).length,
    [employees],
  );

  const visibleEmployees = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return employees.filter((emp) => {
      if (selectedCompanyId != null && emp.company.id !== selectedCompanyId) return false;
      if (!q) return true;
      return emp.searchText.includes(q);
    });
  }, [employees, searchQuery, selectedCompanyId]);

  const isLocallyFiltered = selectedCompanyId != null || Boolean(searchQuery.trim());
  const visibleShareChips =
    analytics.companyShares.length > 5
      ? analytics.companyShares.slice(0, 4)
      : analytics.companyShares;
  const overflowCompanyCount = analytics.companyShares.length - visibleShareChips.length;

  const openSearch = () => {
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchWrapRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    });
  };

  const closeSearch = () => {
    setSearchQuery("");
    setSearchOpen(false);
  };

  return (
    <section
      aria-label="Bảng xếp hạng Top 10 nhân viên theo Total Score"
      data-updating={updating ? "true" : "false"}
      className="ds-stats-card flex min-w-0 flex-col gap-3.5 p-4 transition-opacity duration-[180ms] sm:p-5 data-[updating=true]:opacity-[0.68]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="ds-section-icon shrink-0" data-tone="orange">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-primary">
                BXH Top 10 Nhân viên – Total Score
              </h2>
              {!loading && topTieCount > 1 ? (
                <TagBadge label={`${topTieCount} đồng hạng #1`} tone="orange" />
              ) : null}
              {updating ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-secondary">
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Đang lọc…
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-secondary">
              {loading
                ? "Đang tải bảng xếp hạng nhân viên…"
                : `${employees.length} nhân sự đạt điểm cao nhất ${
                    selectedCompanyCount > 0
                      ? `trong ${selectedCompanyCount} công ty đã chọn`
                      : "toàn tập đoàn"
                  }`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!loading && employees.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/35 px-2.5 py-1 text-xs tabular-nums text-secondary">
              <span>
                Đỉnh{" "}
                <strong className="font-bold text-primary">
                  {formatScoreFixed(analytics.topScore)}
                </strong>
                {topTieCount > 1 ? ` (×${topTieCount})` : ""}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                TB{" "}
                <strong className="font-semibold text-primary">
                  {formatScoreFixed(analytics.avgScore)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Biên độ{" "}
                <strong className="font-semibold text-primary">
                  {analytics.spread.toFixed(2)} đ
                </strong>
              </span>
            </div>
          ) : null}

          {!loading && employees.length > 0 ? (
            searchOpen ? (
              <div
                ref={searchWrapRef}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeSearch();
                }}
                className="flex items-center gap-1"
              >
                <div className="w-44 sm:w-52">
                  <AppSearchInput
                    label="Tìm trong bảng xếp hạng Top 10"
                    placeholder="Tìm tên, mã NV…"
                    value={searchQuery}
                    onChange={setSearchQuery}
                    size="sm"
                  />
                </div>
                <AppIconButton
                  label="Đóng ô tìm kiếm"
                  size="sm"
                  variant="ghost"
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={closeSearch}
                />
              </div>
            ) : (
              <AppIconButton
                label="Tìm kiếm trong Top 10"
                size="sm"
                variant="secondary"
                icon={<Search className="h-3.5 w-3.5" />}
                onClick={openSearch}
              />
            )
          ) : null}
        </div>
      </div>

      {/* Company Share Strip */}
      {!loading && employees.length > 0 && analytics.companyShares.length >= 2 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/20 p-3">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-track"
            aria-hidden="true"
          >
            {analytics.companyShares.map((share) => {
              const activeFilter = hoveredCompanyId ?? selectedCompanyId;
              const isDimmed = activeFilter != null && activeFilter !== share.company.id;
              return (
                <div
                  key={share.company.id}
                  style={{
                    width: `${share.sharePct}%`,
                    backgroundColor: share.color,
                    opacity: isDimmed ? 0.25 : 1,
                  }}
                  className="h-full transition-opacity duration-150"
                  title={`${share.company.name}: ${share.count} nhân sự (${formatPercent(share.sharePct)})`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-active={selectedCompanyId === null ? "true" : "false"}
              onClick={() => setSelectedCompanyId(null)}
              className="ds-stats-legend-chip"
            >
              <span>Tất cả</span>
              <strong className="tabular-nums">{employees.length}</strong>
            </button>
            {visibleShareChips.map((share) => {
              const isSelected = selectedCompanyId === share.company.id;
              return (
                <button
                  key={share.company.id}
                  type="button"
                  data-active={isSelected ? "true" : "false"}
                  onMouseEnter={() => setHoveredCompanyId(share.company.id)}
                  onMouseLeave={() => setHoveredCompanyId(null)}
                  onFocus={() => setHoveredCompanyId(share.company.id)}
                  onBlur={() => setHoveredCompanyId(null)}
                  onClick={() =>
                    setSelectedCompanyId((prev) =>
                      prev === share.company.id ? null : share.company.id,
                    )
                  }
                  title={share.company.name}
                  className="ds-stats-legend-chip"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: share.color }}
                    aria-hidden="true"
                  />
                  <span>{share.company.code}</span>
                  <strong className="tabular-nums">{share.count}</strong>
                  <span className="text-[11px] text-secondary">
                    ({formatPercent(share.sharePct, 0)})
                  </span>
                </button>
              );
            })}
            {overflowCompanyCount > 0 ? (
              <span className="inline-flex items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-secondary">
                +{overflowCompanyCount} đơn vị khác
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Content */}
      {loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} width="100%" height={48} index={idx} />
          ))}
        </div>
      ) : employees.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-secondary">
          Không có nhân sự nào trong bảng xếp hạng cho bộ lọc hiện tại.
        </div>
      ) : visibleEmployees.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-secondary">
          Không tìm thấy nhân viên phù hợp trong Top 10 với điều kiện lọc hiện tại.
        </div>
      ) : (
        <DragScrollArea className="overflow-x-auto overscroll-x-contain rounded-xl border border-border bg-surface">
          <div role="table" aria-label="Top 10 nhân viên" className="min-w-[650px]">
            {/* Header rowgroup */}
            <div role="rowgroup">
              <div
                role="row"
                data-has-plot={analytics.showDotPlot ? "true" : "false"}
                className="grid items-center gap-3 border-b border-border bg-[var(--color-background-muted)] px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-secondary data-[has-plot=false]:grid-cols-[56px_minmax(200px,1.55fr)_minmax(160px,1.2fr)_96px] data-[has-plot=true]:grid-cols-[52px_minmax(170px,1.45fr)_minmax(132px,1.1fr)_minmax(128px,1fr)_86px]"
              >
                <div role="columnheader" className="text-center">
                  Hạng
                </div>
                <div role="columnheader">Nhân viên</div>
                <div role="columnheader">Công ty</div>
                {analytics.showDotPlot ? (
                  <div
                    role="columnheader"
                    className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <span>{analytics.axisMin.toFixed(1)}</span>
                    <span className="font-semibold text-primary">
                      TB {formatScoreFixed(analytics.avgScore)}
                    </span>
                    <span>{analytics.axisMax.toFixed(1)}</span>
                  </div>
                ) : null}
                <div role="columnheader" className="text-right">
                  Điểm / 100
                </div>
              </div>
            </div>

            {/* Body rowgroup */}
            <div role="rowgroup" className="divide-y divide-border">
              {visibleEmployees.map((emp, idx) => {
                const prev = idx > 0 ? visibleEmployees[idx - 1] : null;
                const next = idx < visibleEmployees.length - 1 ? visibleEmployees[idx + 1] : null;
                const sameAsPrev = Boolean(emp.isTied && prev && prev.rank === emp.rank);
                const sameAsNext = Boolean(emp.isTied && next && next.rank === emp.rank);
                const tieRail = !emp.isTied
                  ? undefined
                  : sameAsPrev && sameAsNext
                    ? "middle"
                    : sameAsPrev
                      ? "end"
                      : sameAsNext
                        ? "start"
                        : "single";

                const isLeader = emp.rank === 1;
                const isLeaderEnd =
                  !isLocallyFiltered && isLeader && Boolean(next && next.rank > 1);
                const isDimmed =
                  hoveredCompanyId != null && hoveredCompanyId !== emp.company.id;

                const podium =
                  emp.rank === 1
                    ? "gold"
                    : emp.rank === 2
                      ? "silver"
                      : emp.rank === 3
                        ? "bronze"
                        : undefined;

                const dotPct =
                  analytics.axisMax > analytics.axisMin
                    ? Math.max(
                        0,
                        Math.min(
                          100,
                          ((emp.totalScore - analytics.axisMin) /
                            (analytics.axisMax - analytics.axisMin)) *
                            100,
                        ),
                      )
                    : 50;
                const isAboveAvg = emp.totalScore >= analytics.avgScore - 1e-6;
                const dotTier = isLeader ? "leader" : isAboveAvg ? "above" : "below";
                const companyColor =
                  shareColorByCompanyId.get(emp.company.id) ?? "var(--color-accent)";

                const rankTitle = emp.isTied
                  ? `Đồng hạng #${emp.rank}`
                  : emp.rank > idx + 1
                    ? `Hạng #${emp.rank} (sau các nhân sự đồng hạng phía trên)`
                    : `Hạng #${emp.rank}`;

                return (
                  <div
                    key={emp.key}
                    role="row"
                    data-has-plot={analytics.showDotPlot ? "true" : "false"}
                    data-leader={isLeader ? "true" : "false"}
                    data-leader-end={isLeaderEnd ? "true" : "false"}
                    data-tie-rail={tieRail}
                    data-dimmed={isDimmed ? "true" : "false"}
                    className="ds-stats-lb-row grid items-center gap-3 px-3.5 py-2.5 data-[has-plot=false]:grid-cols-[56px_minmax(200px,1.55fr)_minmax(160px,1.2fr)_96px] data-[has-plot=true]:grid-cols-[52px_minmax(170px,1.45fr)_minmax(132px,1.1fr)_minmax(128px,1fr)_86px]"
                  >
                    {/* Rank */}
                    <div
                      role="cell"
                      className="flex items-center justify-center"
                      title={rankTitle}
                    >
                      {podium ? (
                        <span
                          className={`inline-flex h-6 min-w-8 items-center justify-center rounded-full border px-[7px] text-xs font-extrabold tabular-nums ${
                            podium === "gold"
                              ? "border-[var(--podium-gold-border)] bg-[var(--podium-gold-bg)] text-[var(--podium-gold-ink)]"
                              : podium === "silver"
                                ? "border-[var(--podium-silver-border)] bg-[var(--podium-silver-bg)] text-[var(--podium-silver-ink)]"
                                : "border-[var(--podium-bronze-border)] bg-[var(--podium-bronze-bg)] text-[var(--podium-bronze-ink)]"
                          }`}
                        >
                          {emp.rankLabel}
                        </span>
                      ) : (
                        <span className="text-xs font-bold tabular-nums text-secondary">
                          {emp.isTied ? emp.rankLabel : emp.rank}
                        </span>
                      )}
                    </div>

                    {/* Employee */}
                    <div role="cell" className="min-w-0">
                      <UserIdentityCell
                        name={emp.fullName}
                        subtitle={emp.systemCode}
                        size="sm"
                      />
                    </div>

                    {/* Company */}
                    <div role="cell" className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: companyColor }}
                        aria-hidden="true"
                      />
                      <CompanyChip
                        companyCode={emp.company.code}
                        companyName={emp.company.name}
                        size="sm"
                      />
                      {emp.company.name && emp.company.name !== emp.company.code ? (
                        <span
                          className="min-w-0 truncate text-xs text-secondary"
                          title={emp.company.name}
                        >
                          {emp.company.name}
                        </span>
                      ) : null}
                    </div>

                    {/* Zoomed Dot-Plot */}
                    {analytics.showDotPlot ? (
                      <div role="cell" className="flex items-center px-1">
                        <div className="relative h-5 w-full" aria-hidden="true">
                          <span className="absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 rounded-full bg-border" />
                          <span
                            className="absolute top-0.5 bottom-0.5 w-[1.5px] -translate-x-1/2 bg-[var(--color-text-disabled)]"
                            style={{ left: `${analytics.avgPosPct}%` }}
                          />
                          <span
                            className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[var(--color-text-disabled)] data-[above=true]:bg-[var(--chart-series-0)]"
                            data-above={isAboveAvg ? "true" : "false"}
                            style={{
                              left: `${Math.min(dotPct, analytics.avgPosPct)}%`,
                              width: `${Math.abs(dotPct - analytics.avgPosPct)}%`,
                            }}
                          />
                          <span
                            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--color-background-surface)] shadow-[0_1px_3px_var(--shell-shadow-soft)] ${
                              dotTier === "leader"
                                ? "h-3 w-3 bg-[var(--podium-gold-ink)]"
                                : dotTier === "above"
                                  ? "h-2.5 w-2.5 bg-[var(--chart-series-0)]"
                                  : "h-2.5 w-2.5 bg-[var(--color-text-secondary)]"
                            }`}
                            style={{ left: `${dotPct}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {/* Score + Delta */}
                    <div role="cell" className="flex flex-col items-end justify-center tabular-nums">
                      <strong
                        className={`text-sm font-extrabold ${
                          dotTier === "leader"
                            ? "text-success"
                            : dotTier === "above"
                              ? "text-accent"
                              : "text-primary"
                        }`}
                      >
                        {formatScoreFixed(emp.totalScore)}
                      </strong>
                      <span className="text-[11px] font-medium text-secondary">
                        {formatDeltaScore(emp.totalScore, analytics.topScore)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </DragScrollArea>
      )}
    </section>
  );
}
