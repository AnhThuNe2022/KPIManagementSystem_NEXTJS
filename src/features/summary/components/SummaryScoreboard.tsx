"use client";

import React from "react";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { Award, CheckSquare, Download, FileArchive, X } from "lucide-react";
import { AppButton } from "@/components/ds";
import { formatScore } from "@/lib/format/formatters";

export interface BandBucket {
  label: string;
  tier: "A" | "B" | "C" | "D" | "unknown";
  count: number;
  percent: number;
}

export interface ScoreboardMetrics {
  avgMgr: number | null;
  avgSelf: number | null;
  delta: number | null;
  avgR: number | null;
  canApproveCount: number;
  totalLoaded: number;
  bands: BandBucket[];
}

export interface SummaryScoreboardProps {
  scoreboard: ScoreboardMetrics;
  isLoading: boolean;
  isPartialScope: boolean;
  total: number;
  selectedCount: number;
  activeBand: string | null;
  isTaskBusy: boolean;
  onActiveBandChange: (band: string | null) => void;
  onSelectAll: () => void;
  onExportSummaryAll: () => void;
  onExportDetailAll: () => void;
}

export function SummaryScoreboard({
  scoreboard,
  isLoading,
  isPartialScope,
  total,
  selectedCount,
  activeBand,
  isTaskBusy,
  onActiveBandChange,
  onSelectAll,
  onExportSummaryAll,
  onExportDetailAll,
}: SummaryScoreboardProps) {
  return (
    <section aria-label="Tổng quan chất lượng KPI">
      <Card padding={4} className="ds-summary-board">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="grid grid-cols-3 gap-3">
              <Skeleton width="100%" height={78} radius={3} index={0} />
              <Skeleton width="100%" height={78} radius={3} index={1} />
              <Skeleton width="100%" height={78} radius={3} index={2} />
            </div>
            <div className="flex flex-col justify-center gap-3">
              <Skeleton width={210} height={16} index={0} />
              <Skeleton width="100%" height={14} radius="rounded" index={1} />
              <div className="flex gap-2">
                <Skeleton width={76} height={26} radius="rounded" index={1} />
                <Skeleton width={76} height={26} radius="rounded" index={2} />
                <Skeleton width={76} height={26} radius="rounded" index={2} />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-center">
              {/* Left: 3 Clean Executive Averages */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="ds-summary-stat" data-tone="blue">
                  <span className="text-[11.5px] font-semibold text-secondary">
                    Điểm TB Quản lý
                  </span>
                  <div className="ds-summary-stat-val mt-1">
                    {scoreboard.avgMgr !== null ? formatScore(scoreboard.avgMgr) : "—"}
                  </div>
                  <span className="mt-0.5 text-[11px] tabular-nums text-secondary">
                    {scoreboard.delta !== null
                      ? `${scoreboard.delta > 0 ? "+" : ""}${scoreboard.delta} so với tự ĐG`
                      : isPartialScope
                        ? "Trên trang hiện tại"
                        : "Toàn bộ bộ lọc"}
                  </span>
                </div>

                <div className="ds-summary-stat">
                  <span className="text-[11.5px] font-semibold text-secondary">
                    Tỷ lệ R% trung bình
                  </span>
                  <div className="ds-summary-stat-val mt-1">
                    {scoreboard.avgR !== null ? `${scoreboard.avgR}%` : "—"}
                  </div>
                  <span className="mt-0.5 text-[11px] text-secondary">
                    {isPartialScope ? "Tính trên trang hiện tại" : `${scoreboard.totalLoaded} hồ sơ`}
                  </span>
                </div>

                <div className="ds-summary-stat" data-tone="green">
                  <span className="text-[11.5px] font-semibold text-secondary">
                    Đủ quyền duyệt
                  </span>
                  <div className="ds-summary-stat-val mt-1">
                    {scoreboard.canApproveCount}
                    <span className="text-sm font-semibold text-secondary">
                      /{scoreboard.totalLoaded}
                    </span>
                  </div>
                  <span className="mt-0.5 text-[11px] text-secondary">
                    {scoreboard.canApproveCount === scoreboard.totalLoaded && scoreboard.totalLoaded > 0
                      ? "Sẵn sàng phê duyệt"
                      : "Hồ sơ đủ điều kiện"}
                  </span>
                </div>
              </div>

              {/* Right: Interactive Band Distribution Bar + Clickable Legend Pills */}
              <div className="flex flex-col gap-2.5 lg:border-l lg:border-border lg:pl-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-secondary">
                    <Award className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Phân bố xếp loại</span>
                    <span className="font-normal normal-case tracking-normal text-secondary">
                      (bấm để lọc nhanh)
                    </span>
                  </div>

                  {activeBand ? (
                    <AppButton
                      label={`Bỏ lọc xếp loại ${activeBand}`}
                      variant="ghost"
                      size="sm"
                      icon={<X className="h-3.5 w-3.5" />}
                      onClick={() => onActiveBandChange(null)}
                    />
                  ) : null}
                </div>

                {scoreboard.bands.length > 0 ? (
                  <>
                    <div
                      className="ds-band-bar"
                      role="group"
                      aria-label="Thanh phân bố xếp loại KPI"
                    >
                      {scoreboard.bands.map((bucket) => {
                        const isSelected = activeBand === bucket.label;
                        const isDimmed = Boolean(activeBand) && !isSelected;
                        return (
                          <Tooltip
                            key={bucket.label}
                            content={`Xếp loại ${bucket.label}: ${bucket.count} hồ sơ (${Math.round(bucket.percent)}%) — nhấn để lọc`}
                            placement="above"
                          >
                            <button
                              type="button"
                              data-tier={bucket.tier}
                              data-dimmed={isDimmed ? "true" : undefined}
                              style={{ width: `${Math.max(bucket.percent, 4)}%` }}
                              onClick={() =>
                                onActiveBandChange(isSelected ? null : bucket.label)
                              }
                              aria-label={`Lọc xếp loại ${bucket.label} (${bucket.count} hồ sơ)`}
                              className="ds-band-seg border-0 p-0"
                            />
                          </Tooltip>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {scoreboard.bands.map((bucket) => {
                        const isSelected = activeBand === bucket.label;
                        const isDimmed = Boolean(activeBand) && !isSelected;
                        return (
                          <button
                            key={bucket.label}
                            type="button"
                            data-active={isSelected ? "true" : undefined}
                            data-dimmed={isDimmed ? "true" : undefined}
                            onClick={() =>
                              onActiveBandChange(isSelected ? null : bucket.label)
                            }
                            className="ds-band-legend-btn"
                          >
                            <span className="ds-band-dot" data-tier={bucket.tier} aria-hidden="true" />
                            <span>{bucket.label === "—" ? "Chưa xếp" : bucket.label}</span>
                            <span className="text-secondary">({bucket.count})</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-secondary">
                    Chưa có dữ liệu xếp loại trong danh sách hiện tại.
                  </p>
                )}
              </div>
            </div>

            <Divider />

            {/* Quiet Utility Strip: Select All + Excel Exports (keeps PageHeader airy) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-secondary">
                {selectedCount > 0 ? (
                  <>
                    Đang chọn{" "}
                    <strong className="font-semibold tabular-nums text-primary">
                      {selectedCount}
                    </strong>{" "}
                    hồ sơ để thao tác hàng loạt.
                  </>
                ) : (
                  "Thao tác nhanh trên toàn bộ danh sách theo bộ lọc:"
                )}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <AppButton
                  label={`Chọn tất cả (${total})`}
                  variant="secondary"
                  size="sm"
                  icon={<CheckSquare className="h-3.5 w-3.5" />}
                  isDisabled={total === 0 || isTaskBusy}
                  onClick={onSelectAll}
                />
                <AppButton
                  label="Excel tổng hợp"
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  isDisabled={total === 0 || isTaskBusy}
                  onClick={onExportSummaryAll}
                />
                <AppButton
                  label="Excel chi tiết (ZIP)"
                  variant="secondary"
                  size="sm"
                  icon={<FileArchive className="h-3.5 w-3.5" />}
                  isDisabled={total === 0 || isTaskBusy}
                  onClick={onExportDetailAll}
                />
              </div>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
