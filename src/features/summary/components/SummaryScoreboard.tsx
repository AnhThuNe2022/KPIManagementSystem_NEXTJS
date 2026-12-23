"use client";

import React from "react";
import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { Award, CheckSquare, Download, FileArchive, FileSpreadsheet, X } from "lucide-react";
import { AppButton, AppDropdownButton } from "@/components/ds";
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
  onExportSummarySelected: () => void;
  onExportDetailSelected: () => void;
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
  onExportSummarySelected,
  onExportDetailSelected,
  onExportSummaryAll,
  onExportDetailAll,
}: SummaryScoreboardProps) {
  return (
    <section aria-label="Tổng quan chất lượng KPI">
      <Card padding={3} className="ds-summary-board relative overflow-hidden rounded-[18px] border border-border">
        {isLoading ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Skeleton width={150} height={34} radius={2} index={0} />
                <Skeleton width={130} height={34} radius={2} index={1} />
                <Skeleton width={140} height={34} radius={2} index={2} />
              </div>
              <div className="flex gap-2">
                <Skeleton width={110} height={34} radius={2} index={1} />
                <Skeleton width={110} height={34} radius={2} index={2} />
              </div>
            </div>
            <Skeleton width="100%" height={24} radius="rounded" index={1} />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {/* Row 1: Compact inline KPI metrics + Batch/Export tools */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-baseline gap-2 rounded-lg border border-blue-ring/50 bg-blue-subtle/40 px-2.5 py-1.5 text-xs tabular-nums"
                  title={
                    isPartialScope
                      ? "Điểm TB Quản lý (tính trên trang hiện tại)"
                      : "Điểm TB Quản lý"
                  }
                >
                  <span className="font-medium text-secondary">TB Quản lý</span>
                  <strong className="text-sm font-extrabold text-primary">
                    {scoreboard.avgMgr !== null ? formatScore(scoreboard.avgMgr) : "—"}
                  </strong>
                  {scoreboard.delta !== null ? (
                    <span className="text-[11px] text-secondary">
                      ({scoreboard.delta > 0 ? "+" : ""}
                      {scoreboard.delta} vs tự ĐG)
                    </span>
                  ) : null}
                </div>

                <div
                  className="inline-flex items-baseline gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs tabular-nums"
                  title={isPartialScope ? "Tỷ lệ chi trung bình trên trang hiện tại" : "Tỷ lệ chi trung bình"}
                >
                  <span className="font-medium text-secondary">R TB</span>
                  <strong className="text-sm font-extrabold text-primary">
                    {formatScore(scoreboard.avgR)}
                  </strong>
                </div>

                <div className="inline-flex items-baseline gap-2 rounded-lg border border-green-ring/50 bg-green-subtle/40 px-2.5 py-1.5 text-xs tabular-nums">
                  <span className="font-medium text-secondary">Đủ quyền duyệt</span>
                  <strong className="text-sm font-extrabold text-primary">
                    {scoreboard.canApproveCount}/{scoreboard.totalLoaded}
                  </strong>
                </div>

                {selectedCount > 0 ? (
                  <span className="text-xs font-medium text-accent tabular-nums">
                    · Đang chọn <strong>{selectedCount}</strong>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <AppButton
                  label={`Chọn tất cả (${total})`}
                  variant="secondary"
                  size="sm"
                  icon={<CheckSquare className="h-3.5 w-3.5" />}
                  isDisabled={total === 0 || isTaskBusy}
                  onClick={onSelectAll}
                />
                <AppDropdownButton
                  label="Xuất tổng hợp"
                  icon={<FileSpreadsheet className="h-3.5 w-3.5" />}
                  tone="green"
                  isDisabled={total === 0 || isTaskBusy}
                  items={[
                    {
                      id: "export-summary-selected",
                      label: `Xuất đã chọn (${selectedCount})`,
                      icon: <CheckSquare className="h-4 w-4" />,
                      isDisabled: selectedCount === 0 || isTaskBusy,
                      onClick: onExportSummarySelected,
                    },
                    {
                      id: "export-summary-all",
                      label: `Xuất tất cả (${total})`,
                      icon: <Download className="h-4 w-4" />,
                      isDisabled: total === 0 || isTaskBusy,
                      onClick: onExportSummaryAll,
                    },
                  ]}
                />
                <AppDropdownButton
                  label="Xuất chi tiết (ZIP)"
                  icon={<FileArchive className="h-3.5 w-3.5" />}
                  tone="green"
                  isDisabled={total === 0 || isTaskBusy}
                  items={[
                    {
                      id: "export-detail-selected",
                      label: `Xuất đã chọn (${selectedCount})`,
                      icon: <CheckSquare className="h-4 w-4" />,
                      isDisabled: selectedCount === 0 || isTaskBusy,
                      onClick: onExportDetailSelected,
                    },
                    {
                      id: "export-detail-all",
                      label: `Xuất tất cả (${total})`,
                      icon: <FileArchive className="h-4 w-4" />,
                      isDisabled: total === 0 || isTaskBusy,
                      onClick: onExportDetailAll,
                    },
                  ]}
                />
              </div>
            </div>

            {/* Row 2: Compact inline Band Distribution Bar + Clickable Filter Pills */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-2">
              <div className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-secondary">
                <Award className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Xếp loại:</span>
              </div>

              {scoreboard.bands.length > 0 ? (
                <>
                  <div
                    className="flex h-3 w-28 shrink-0 gap-[3px] overflow-hidden rounded-full bg-[var(--color-background-muted)] p-0.5 sm:w-40"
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
                            className="ds-band-seg h-full min-w-2.5 cursor-pointer rounded-full border-0 p-0 data-[dimmed=true]:opacity-[0.28]"
                          />
                        </Tooltip>
                      );
                    })}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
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
                          className="ds-band-legend-btn inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-primary hover:border-[var(--color-border-emphasized)] hover:bg-[var(--color-background-muted)] data-[active=true]:border-[var(--ribbon-blue-border)] data-[active=true]:bg-[var(--ribbon-blue-bg)] data-[active=true]:text-[var(--ribbon-blue-ink)] data-[dimmed=true]:opacity-[0.52]"
                        >
                          <span className="ds-band-dot h-2 w-2 shrink-0 rounded-full" data-tier={bucket.tier} aria-hidden="true" />
                          <span>{bucket.label === "—" ? "Chưa xếp" : bucket.label}</span>
                          <span className="text-secondary">({bucket.count})</span>
                        </button>
                      );
                    })}
                  </div>

                  {activeBand ? (
                    <AppButton
                      label={`Bỏ lọc ${activeBand}`}
                      variant="ghost"
                      size="sm"
                      icon={<X className="h-3.5 w-3.5" />}
                      onClick={() => onActiveBandChange(null)}
                    />
                  ) : null}
                </>
              ) : (
                <span className="text-xs text-secondary">
                  Chưa có dữ liệu xếp loại trong danh sách hiện tại.
                </span>
              )}
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
