"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Cross2Icon,
  MagnifyingGlassIcon,
  ReloadIcon,
  StarIcon,
} from "@radix-ui/react-icons";
import {
  computeLeaderboardAnalytics,
  formatAxisTick,
  formatDeltaScore,
  formatPercent,
  formatScoreFixed,
  hashAvatarTone,
  normalizeSearchText,
  type RankedTopEmployee,
} from "../types";

interface TopEmployeeLeaderboardProps {
  employees: readonly RankedTopEmployee[];
  companyColorMap: ReadonlyMap<number, string>;
  resetKey?: string;
  loading: boolean;
  updating: boolean;
  selectedCompanyCount: number;
}

function podiumTier(rank: number): "gold" | "silver" | "bronze" | undefined {
  if (rank === 1) return "gold";
  if (rank === 2) return "silver";
  if (rank === 3) return "bronze";
  return undefined;
}

export function TopEmployeeLeaderboard({
  employees,
  companyColorMap,
  resetKey,
  loading,
  updating,
  selectedCompanyCount,
}: TopEmployeeLeaderboardProps) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [hoveredCompanyId, setHoveredCompanyId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedCompanyId(null);
    setHoveredCompanyId(null);
    setSearchQuery("");
    setSearchOpen(false);
  }, [resetKey]);

  const analytics = useMemo(
    () => computeLeaderboardAnalytics(employees, companyColorMap),
    [companyColorMap, employees],
  );

  const shareColorMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const share of analytics.companyShares) {
      map.set(share.company.id, share.color);
    }
    return map;
  }, [analytics.companyShares]);

  const activeCompanyId =
    selectedCompanyId != null &&
    analytics.companyShares.some((s) => s.company.id === selectedCompanyId)
      ? selectedCompanyId
      : null;

  const activeHoverId =
    hoveredCompanyId != null &&
    analytics.companyShares.some((s) => s.company.id === hoveredCompanyId)
      ? hoveredCompanyId
      : null;

  const cleanSearch = normalizeSearchText(searchQuery);
  const isLocallyFiltered = activeCompanyId != null || Boolean(cleanSearch);

  const visibleEmployees = useMemo(() => {
    return employees.filter((person) => {
      if (activeCompanyId != null && person.company.id !== activeCompanyId) {
        return false;
      }
      if (!cleanSearch) return true;
      const haystack = normalizeSearchText(
        `${person.fullName} ${person.systemCode} ${person.company.code} ${person.company.name}`,
      );
      return haystack.includes(cleanSearch);
    });
  }, [activeCompanyId, cleanSearch, employees]);

  const topTieCount = employees.filter((item) => item.rank === 1).length;
  const maxChips = analytics.companyShares.length > 5 ? 4 : analytics.companyShares.length;
  const visibleShares = analytics.companyShares.slice(0, maxChips);
  const hiddenShareCount = Math.max(0, analytics.companyShares.length - maxChips);

  function openSearch() {
    setSearchOpen(true);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }

  function closeSearch() {
    setSearchQuery("");
    setSearchOpen(false);
  }

  return (
    <section
      className="hr-stats__card hr-stats__leaderboard"
      aria-labelledby="hr-stats-top10-title"
      data-updating={updating || undefined}
    >
      {/* Header */}
      <div className="hr-stats__leaderboardHeader">
        <div className="hr-stats__leaderboardHeading">
          <div className="hr-stats__leaderboardTitleRow">
            <span className="hr-stats__trophyIcon" aria-hidden="true">
              <StarIcon />
            </span>
            <h2 id="hr-stats-top10-title">BXH Top 10 Nhân viên – Total Score</h2>
            {topTieCount > 1 && !loading && (
              <span className="hr-stats__metaBadge hr-stats__metaBadge--tie">
                {topTieCount} đồng hạng #1
              </span>
            )}
            {updating && (
              <span className="hr-stats__metaBadge hr-stats__metaBadge--sync">
                <ReloadIcon className="hr-stats__spinning" aria-hidden="true" />
                Đang lọc…
              </span>
            )}
          </div>
          <p>
            {loading
              ? "Đang tải bảng xếp hạng nhân sự…"
              : employees.length
                ? `${employees.length} nhân sự đạt điểm cao nhất${selectedCompanyCount > 0 ? ` trong ${selectedCompanyCount} công ty đã chọn` : " toàn tập đoàn"}`
                : "Chưa ghi nhận nhân sự có điểm trong kỳ và phạm vi đã chọn"}
          </p>
        </div>

        <div className="hr-stats__leaderboardTools">
          {!loading && employees.length > 0 && (
            <div className="hr-stats__microInsights" aria-label="Tóm tắt phân bố Top 10">
              <span>
                Đỉnh <strong>{formatScoreFixed(analytics.topScore)}</strong>
                {topTieCount > 1 ? ` (×${topTieCount})` : ""}
              </span>
              <span className="hr-stats__microSep" aria-hidden="true">
                ·
              </span>
              <span>
                TB <strong>{formatScoreFixed(analytics.avgScore)}</strong>
              </span>
              <span className="hr-stats__microSep" aria-hidden="true">
                ·
              </span>
              <span>
                Biên độ <strong>{formatScoreFixed(analytics.spread)} đ</strong>
              </span>
            </div>
          )}

          {searchOpen ? (
            <div className="hr-stats__searchBox hr-stats__searchBox--inline">
              <MagnifyingGlassIcon
                className="hr-stats__searchIcon"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") closeSearch();
                }}
                placeholder="Tìm tên, mã NV…"
                aria-label="Tìm kiếm nhân viên hoặc mã nhân viên trong BXH Top 10"
              />
              <button
                type="button"
                className="hr-stats__searchClear"
                onClick={closeSearch}
                aria-label="Đóng tìm kiếm"
              >
                <Cross2Icon aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="hr-stats__searchToggle"
              disabled={loading || !employees.length}
              onClick={openSearch}
              aria-label="Tìm kiếm nhân viên, mã NV"
              title="Tìm kiếm nhân viên, mã NV"
            >
              <MagnifyingGlassIcon aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Company Share Strip */}
      {!loading && employees.length > 0 && analytics.companyShares.length >= 2 && (
        <div
          className="hr-stats__shareStrip"
          aria-label="Cơ cấu công ty trong Top 10"
        >
          <div className="hr-stats__shareBar" aria-hidden="true">
            {analytics.companyShares.map((share) => {
              const dimmed =
                (activeHoverId != null && activeHoverId !== share.company.id) ||
                (activeCompanyId != null && activeCompanyId !== share.company.id);
              return (
                <span
                  key={share.company.id}
                  className="hr-stats__shareSeg"
                  data-dimmed={dimmed || undefined}
                  style={{
                    width: `${share.sharePct}%`,
                    background: share.color,
                  }}
                  title={`${share.company.name}: ${share.count} nhân sự (${formatPercent(share.sharePct, 0)})`}
                />
              );
            })}
          </div>

          <div
            className="hr-stats__shareChips"
            onMouseLeave={() => setHoveredCompanyId(null)}
          >
            <button
              type="button"
              className="hr-stats__shareChip"
              data-active={activeCompanyId === null || undefined}
              aria-pressed={activeCompanyId === null}
              onClick={() => setSelectedCompanyId(null)}
            >
              <span>Tất cả</span>
              <strong>{employees.length}</strong>
            </button>

            {visibleShares.map((share) => {
              const isSelected = activeCompanyId === share.company.id;
              return (
                <button
                  key={share.company.id}
                  type="button"
                  className="hr-stats__shareChip"
                  data-active={isSelected || undefined}
                  aria-pressed={isSelected}
                  title={`${share.company.name} — Rê chuột để làm nổi bật, bấm để lọc`}
                  onMouseEnter={() => setHoveredCompanyId(share.company.id)}
                  onFocus={() => setHoveredCompanyId(share.company.id)}
                  onBlur={() =>
                    setHoveredCompanyId((prev) =>
                      prev === share.company.id ? null : prev,
                    )
                  }
                  onClick={() =>
                    setSelectedCompanyId((prev) =>
                      prev === share.company.id ? null : share.company.id,
                    )
                  }
                >
                  <span
                    className="hr-stats__shareDot"
                    style={{ background: share.color }}
                    aria-hidden="true"
                  />
                  <span>{share.company.code}</span>
                  <strong>
                    {share.count} ({formatPercent(share.sharePct, 0)})
                  </strong>
                </button>
              );
            })}

            {hiddenShareCount > 0 && (
              <span className="hr-stats__shareMore">
                +{hiddenShareCount} đơn vị khác
              </span>
            )}
          </div>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="hr-stats__tableSkeleton" aria-busy="true">
          {Array.from({ length: 5 }, (_, idx) => (
            <div key={idx} className="hr-stats__tableSkeletonRow">
              <span className="hr-stats__skeleton hr-stats__skeletonCellSm" />
              <span className="hr-stats__skeleton hr-stats__skeletonCellMd" />
              <span className="hr-stats__skeleton hr-stats__skeletonCellSm" />
              <span className="hr-stats__skeleton hr-stats__skeletonCellLg" />
            </div>
          ))}
        </div>
      ) : !employees.length ? (
        <div className="hr-stats__emptyChart hr-stats__emptyChart--compact">
          <p>Không có nhân sự nào trong bảng xếp hạng cho bộ lọc hiện tại.</p>
        </div>
      ) : !visibleEmployees.length ? (
        <div className="hr-stats__emptyChart hr-stats__emptyChart--compact">
          <p>
            Không tìm thấy nhân viên phù hợp trong Top 10 với điều kiện lọc hiện tại.
          </p>
        </div>
      ) : (
        <div className="hr-stats__tableWrap">
          <table className="hr-stats__table">
            <thead>
              <tr>
                <th className="hr-stats__colRank">Hạng</th>
                <th>Nhân viên</th>
                <th className="hr-stats__colCompany">Công ty</th>
                {analytics.showDotPlot && (
                  <th className="hr-stats__colPlot">
                    <div className="hr-stats__plotHeader">
                      <span>Vị thế Top 10</span>
                      <div className="hr-stats__plotAxisBar" aria-hidden="true">
                        <span>{formatAxisTick(analytics.axisMin)}</span>
                        <span className="hr-stats__plotAxisAvg">
                          TB {formatAxisTick(analytics.avgScore)}
                        </span>
                        <span>{formatAxisTick(analytics.axisMax)}</span>
                      </div>
                    </div>
                  </th>
                )}
                <th className="hr-stats__colScore">Điểm / 100</th>
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.map((person, idx) => {
                const tier = podiumTier(person.rank);
                const isLeader = person.rank === 1;
                const isAboveAvg = person.totalScore >= analytics.avgScore;
                const dotTier = isLeader
                  ? "leader"
                  : isAboveAvg
                    ? "above"
                    : "below";

                const prev = idx > 0 ? visibleEmployees[idx - 1] : null;
                const next =
                  idx < visibleEmployees.length - 1
                    ? visibleEmployees[idx + 1]
                    : null;

                const samePrev = Boolean(prev && prev.rank === person.rank);
                const sameNext = Boolean(next && next.rank === person.rank);
                const tieRail = person.isTied
                  ? samePrev && sameNext
                    ? "middle"
                    : samePrev
                      ? "end"
                      : sameNext
                        ? "start"
                        : "single"
                  : undefined;

                const isLeaderGroupEnd =
                  !isLocallyFiltered && isLeader && Boolean(next && next.rank > 1);
                const isDimmed =
                  activeHoverId != null && person.company.id !== activeHoverId;

                let rankTooltip = person.isTied
                  ? `Đồng hạng #${person.rank}`
                  : `Hạng #${person.rank}`;
                if (!isLocallyFiltered && prev && person.rank > prev.rank + 1) {
                  const tiedAbove = employees.filter(
                    (item) => item.rank === prev.rank,
                  ).length;
                  rankTooltip = `${rankTooltip} (sau ${tiedAbove} nhân sự đồng hạng #${prev.rank})`;
                }

                const dotPct = analytics.showDotPlot
                  ? Math.max(
                      0,
                      Math.min(
                        100,
                        ((person.totalScore - analytics.axisMin) /
                          (analytics.axisMax - analytics.axisMin)) *
                          100,
                      ),
                    )
                  : 0;
                const stemLeft = Math.min(dotPct, analytics.avgPosPct);
                const stemWidth = Math.abs(dotPct - analytics.avgPosPct);

                const companyColor =
                  shareColorMap.get(person.company.id) ?? "#64748b";
                const avatarTone = hashAvatarTone(
                  person.userId || person.fullName,
                );

                return (
                  <tr
                    key={person.key}
                    data-leader={isLeader || undefined}
                    data-leader-end={isLeaderGroupEnd || undefined}
                    data-tie-rail={tieRail}
                    data-dimmed={isDimmed || undefined}
                  >
                    <td data-label="Hạng" className="hr-stats__colRank">
                      {person.rank <= 3 ? (
                        <span
                          className="hr-stats__rankBadge"
                          data-podium={tier}
                          title={rankTooltip}
                        >
                          {person.rankLabel}
                        </span>
                      ) : (
                        <span
                          className="hr-stats__rankText"
                          data-tied={person.isTied || undefined}
                          title={rankTooltip}
                        >
                          {person.isTied ? `=${person.rank}` : person.rank}
                        </span>
                      )}
                    </td>

                    <td data-label="Nhân viên">
                      <div className="hr-stats__tablePerson">
                        <span
                          className="hr-stats__avatar"
                          data-avatar-tone={avatarTone}
                          aria-hidden="true"
                        >
                          {person.initials}
                        </span>
                        <div className="hr-stats__personMeta">
                          <strong
                            className="hr-stats__personFullName"
                            title={person.fullName}
                          >
                            {person.fullName}
                          </strong>
                          <span className="hr-stats__personSubCode">
                            {person.systemCode}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td data-label="Công ty" className="hr-stats__colCompany">
                      <div className="hr-stats__tableCompany">
                        <span
                          className="hr-stats__companyCode"
                          title={person.company.name}
                        >
                          <span
                            className="hr-stats__companyIconSlot"
                            aria-hidden="true"
                          >
                            {person.company.logo ? (
                              <Image
                                src={person.company.logo}
                                alt=""
                                width={15}
                                height={15}
                              />
                            ) : (
                              <span
                                className="hr-stats__companyDot"
                                style={{ background: companyColor }}
                              />
                            )}
                          </span>
                          <span>{person.company.code}</span>
                        </span>
                        <span
                          className="hr-stats__companyName"
                          title={person.company.name}
                        >
                          {person.company.name}
                        </span>
                      </div>
                    </td>

                    {analytics.showDotPlot && (
                      <td className="hr-stats__colPlot">
                        <div
                          className="hr-stats__dotPlotWrap"
                          title={`${person.fullName}: ${formatScoreFixed(person.totalScore)} / 100 · TB Top 10: ${formatScoreFixed(analytics.avgScore)}`}
                        >
                          <div className="hr-stats__dotTrack" aria-hidden="true">
                            <span className="hr-stats__dotBaseline" />
                            <span
                              className="hr-stats__dotAvgLine"
                              style={{ left: `${analytics.avgPosPct}%` }}
                            />
                            <span
                              className="hr-stats__dotStem"
                              data-above={isAboveAvg || undefined}
                              style={{
                                left: `${stemLeft}%`,
                                width: `${stemWidth}%`,
                              }}
                            />
                            <span
                              className="hr-stats__dotNode"
                              data-tier={dotTier}
                              style={{ left: `${dotPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    )}

                    <td data-label="Điểm / 100" className="hr-stats__colScore">
                      <div className="hr-stats__scoreStack">
                        <strong
                          className="hr-stats__scoreNum"
                          data-tier={dotTier}
                        >
                          {formatScoreFixed(person.totalScore)}
                        </strong>
                        <span
                          className="hr-stats__scoreDelta"
                          data-leader={isLeader || undefined}
                        >
                          {formatDeltaScore(person.totalScore, analytics.topScore)}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
