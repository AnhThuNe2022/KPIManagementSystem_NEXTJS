"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { ChevronDown, ChevronRight, Eye, Pencil } from "lucide-react";
import {
  AppButton,
  AppEmptyState,
  AppPagination,
  AppSwitch,
  CompanyChip,
  DragScrollArea,
  InlineErrorBanner,
  TableSkeleton,
  TagBadge,
  UserIdentityCell,
  type DataTablePaginationConfig,
} from "@/components/ds";
import type { B2SalaryEvaluationRow } from "../types";
import {
  computeRowAverageScore,
  countScoredMonths,
  formatCoefficient,
  formatP2Score,
  formatVnd,
  getScorePillClass,
  readNumericExtra,
} from "../utils/b2Formatters";
import {
  B2_TOGGLEABLE_COLUMNS,
  type B2ColumnOption,
  type B2MonthlyMetricColumnKey,
  type B2ToggleableColumnKey,
} from "./B2ColumnVisibilityControl";

function verticalAlignClass(align: B2ColumnOption["align"]): string {
  if (align === "right") return "justify-end text-right";
  if (align === "center") return "justify-center text-center";
  return "justify-start text-left";
}

export function B2VerticalListView({
  rows,
  year,
  visibleColumns,
  isLoading,
  error,
  onRetry,
  onEdit,
  pagination,
  renderToolbar,
}: {
  rows: B2SalaryEvaluationRow[];
  year: number;
  visibleColumns: ReadonlySet<B2ToggleableColumnKey>;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onEdit: (row: B2SalaryEvaluationRow, month: number) => void;
  pagination: DataTablePaginationConfig;
  renderToolbar?: (verticalControls: React.ReactNode) => React.ReactNode;
}) {
  const [onlyScoredMonths, setOnlyScoredMonths] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<number>>(() => new Set());

  const showOrg = visibleColumns.has("org");
  const showJobTitle = visibleColumns.has("jobTitle");
  const visibleMetricCols = useMemo(
    () =>
      B2_TOGGLEABLE_COLUMNS.filter(
        (col): col is B2ColumnOption & { key: B2MonthlyMetricColumnKey } =>
          col.group === "month" && visibleColumns.has(col.key),
      ),
    [visibleColumns],
  );

  const verticalGridCols = useMemo(() => {
    const tracks: string[] = ["100px"];
    for (const col of visibleMetricCols) {
      tracks.push(col.key === "note" ? "minmax(140px, 1fr)" : `${col.widthPx}px`);
    }
    tracks.push("80px");
    return tracks.join(" ");
  }, [visibleMetricCols]);

  const verticalMinWidthPx = useMemo(
    () => 180 + visibleMetricCols.reduce((sum, col) => sum + col.widthPx, 0),
    [visibleMetricCols],
  );

  const allCollapsed = useMemo(
    () => rows.length > 0 && rows.every((r) => collapsedIds.has(r.userOrganizationId)),
    [collapsedIds, rows],
  );

  const toggleRow = (orgId: number) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orgId)) next.delete(orgId);
      else next.add(orgId);
      return next;
    });
  };

  const toggleAll = () => {
    if (allCollapsed) {
      setCollapsedIds(new Set());
    } else {
      setCollapsedIds(new Set(rows.map((r) => r.userOrganizationId)));
    }
  };

  const verticalControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-fit shrink-0">
        <AppSwitch
          label="Chỉ hiện tháng có điểm"
          labelSpacing="hug"
          value={onlyScoredMonths}
          onChange={setOnlyScoredMonths}
        />
      </div>
      {rows.length > 0 ? (
        <AppButton
          label={allCollapsed ? "Mở rộng" : "Thu gọn"}
          variant="secondary"
          size="sm"
          onClick={toggleAll}
        />
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {renderToolbar ? renderToolbar(verticalControls) : null}

      {isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <InlineErrorBanner message={error} onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <Card padding={4} elevation="low">
          <AppEmptyState
            title="Chưa có dữ liệu lương P2"
            description="Thử thay đổi năm, công ty, phòng ban hoặc từ khóa tìm kiếm."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
            {rows.map((row) => {
              const scoredCount = countScoredMonths(row);
              const avgScore = computeRowAverageScore(row);
              const isCollapsed = collapsedIds.has(row.userOrganizationId);
              const visibleMonths = onlyScoredMonths
                ? row.months.filter((m) => m.totalScore !== null)
                : row.months;
              const firstScoredMonth =
                row.months.find((m) => m.totalScore !== null)?.month ?? 1;

              return (
                <Card key={row.userOrganizationId} padding={0} elevation="low">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-muted/40 px-3.5 py-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleRow(row.userOrganizationId)}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:bg-muted hover:text-primary"
                        aria-label={
                          isCollapsed
                            ? `Mở rộng 12 tháng của ${row.employeeName}`
                            : `Thu gọn 12 tháng của ${row.employeeName}`
                        }
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <UserIdentityCell
                          name={row.employeeName}
                          code={row.systemCode || "—"}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {showOrg ? (
                        <>
                          <CompanyChip
                            companyCode={row.companyCode}
                            companyName={row.companyName}
                          />
                          {row.departmentName ? (
                            <TagBadge tone="neutral" label={row.departmentName} />
                          ) : null}
                        </>
                      ) : null}
                      {showJobTitle && row.jobTitle ? (
                        <TagBadge tone="blue" label={row.jobTitle} />
                      ) : null}
                      <TagBadge
                        tone={scoredCount > 0 ? "green" : "neutral"}
                        label={`${scoredCount}/12 tháng có điểm`}
                      />
                      {avgScore !== null ? (
                        <TagBadge tone="blue" label={`TB: ${formatP2Score(avgScore)}`} />
                      ) : null}
                      <AppButton
                        label="Chỉnh sửa"
                        variant="secondary"
                        size="sm"
                        icon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => onEdit(row, firstScoredMonth)}
                      />
                    </div>
                  </div>

                  {!isCollapsed ? (
                    visibleMonths.length === 0 ? (
                      <div className="flex items-center justify-between gap-2 px-4 py-3 text-xs text-secondary">
                        <span>Nhân sự này chưa có điểm P2 ở tháng nào trong năm {year}.</span>
                        <AppButton
                          label="Nhập điểm tháng 1"
                          variant="secondary"
                          size="sm"
                          icon={<Pencil className="h-3.5 w-3.5" />}
                          onClick={() => onEdit(row, 1)}
                        />
                      </div>
                    ) : (
                      <DragScrollArea className="overflow-x-auto overscroll-x-contain">
                        <div
                          className="divide-y divide-border text-xs"
                          style={{ minWidth: `${verticalMinWidthPx}px` }}
                        >
                          <div
                            className="grid items-center gap-2 bg-surface px-3.5 py-2 font-semibold text-secondary"
                            style={{ gridTemplateColumns: verticalGridCols }}
                          >
                            <span>Tháng</span>
                            {visibleMetricCols.map((col) => (
                              <span key={col.key} className={verticalAlignClass(col.align)}>
                                {col.shortLabel}
                              </span>
                            ))}
                            <span className="text-right">Thao tác</span>
                          </div>

                          {visibleMonths.map((entry) => {
                            const hasScore = entry.totalScore !== null;
                            const extra = entry.extraData ?? {};
                            return (
                              <div
                                key={entry.month}
                                style={{ gridTemplateColumns: verticalGridCols }}
                                className={`grid items-center gap-2 px-3.5 py-2 transition-colors hover:bg-muted/40 ${
                                  hasScore ? "bg-surface" : "bg-surface/60"
                                }`}
                              >
                                <div className="flex items-center gap-1.5 font-semibold text-primary">
                                  <span
                                    className={`inline-flex h-5 w-8 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold tabular-nums ${
                                      hasScore
                                        ? "border-green-ring bg-green-subtle text-green-vivid"
                                        : "border-border bg-muted text-secondary"
                                    }`}
                                  >
                                    T{entry.month}
                                  </span>
                                  <span>Tháng {entry.month}</span>
                                </div>

                                {visibleMetricCols.map((col) => {
                                  switch (col.key) {
                                    case "view": {
                                      const hasEvalLink =
                                        typeof entry.evaluationId === "number" &&
                                        entry.evaluationId > 0;
                                      return (
                                        <div key={col.key} className="flex justify-center">
                                          {hasEvalLink ? (
                                            <a
                                              href={`/p2EvaluationDetail/${entry.evaluationId}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              title={`Xem chi tiết phiếu P2 Tháng ${entry.month} (#${entry.evaluationId})`}
                                              aria-label={`Xem chi tiết phiếu P2 Tháng ${entry.month}`}
                                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-blue-vivid transition-colors hover:bg-blue-subtle"
                                            >
                                              <Eye className="h-4 w-4" aria-hidden="true" />
                                            </a>
                                          ) : (
                                            <span
                                              title="Chưa có phiếu đánh giá liên kết"
                                              className="inline-flex h-7 w-7 items-center justify-center text-secondary/35"
                                            >
                                              <Eye className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                          )}
                                        </div>
                                      );
                                    }
                                    case "contractIncome":
                                      return (
                                        <span
                                          key={col.key}
                                          className="text-right tabular-nums text-secondary"
                                        >
                                          {formatVnd(
                                            readNumericExtra(extra, "total_contract_income"),
                                        )}
                                      </span>
                                    );
                                  case "baseBonus":
                                    return (
                                      <span
                                        key={col.key}
                                        className="text-right tabular-nums text-secondary"
                                      >
                                        {formatVnd(
                                          readNumericExtra(extra, "p2_base_monthly_bonus"),
                                        )}
                                      </span>
                                    );
                                  case "score":
                                    return (
                                      <div key={col.key} className="flex justify-center">
                                        <span
                                          className={`inline-flex min-w-[44px] items-center justify-center rounded-full border px-2 py-0.5 text-xs font-bold tabular-nums ${getScorePillClass(entry.totalScore)}`}
                                        >
                                          {formatP2Score(entry.totalScore)}
                                        </span>
                                      </div>
                                    );
                                  case "coefficient":
                                    return (
                                      <span
                                        key={col.key}
                                        className="text-center font-medium tabular-nums text-primary"
                                      >
                                        {formatCoefficient(extra.p2_coefficient)}
                                      </span>
                                    );
                                  case "standardDays":
                                    return (
                                      <span
                                        key={col.key}
                                        className="text-center tabular-nums text-secondary"
                                      >
                                        {readNumericExtra(extra, "standard_working_days") ?? "—"}
                                      </span>
                                    );
                                  case "bonusDays":
                                    return (
                                      <span
                                        key={col.key}
                                        className="text-center tabular-nums text-secondary"
                                      >
                                        {readNumericExtra(extra, "bonus_working_days") ?? "—"}
                                      </span>
                                    );
                                  case "proposedAmount":
                                    return (
                                      <span
                                        key={col.key}
                                        className="text-right font-semibold tabular-nums text-primary"
                                      >
                                        {formatVnd(
                                          readNumericExtra(extra, "p2_proposed_amount"),
                                        )}
                                      </span>
                                    );
                                  case "note":
                                    return (
                                      <span
                                        key={col.key}
                                        className="break-words text-secondary"
                                        title={entry.note || undefined}
                                      >
                                        {entry.note || "—"}
                                      </span>
                                    );
                                }
                              })}

                              <div className="flex justify-end">
                                <AppButton
                                  label="Sửa"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => onEdit(row, entry.month)}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </DragScrollArea>
                  )
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {!isLoading && !error && pagination.totalItems > 0 ? (
        <AppPagination {...pagination} />
      ) : null}
    </div>
  );
}
