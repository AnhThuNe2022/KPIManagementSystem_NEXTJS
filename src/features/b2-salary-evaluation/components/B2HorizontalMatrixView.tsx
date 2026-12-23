"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Eye, Pencil } from "lucide-react";
import {
  AppButton,
  AppEmptyState,
  AppPagination,
  CompanyChip,
  InlineErrorBanner,
  TableSkeleton,
  UserIdentityCell,
  useDragScrollX,
  type DataTablePaginationConfig,
} from "@/components/ds";
import type { B2MonthScore, B2SalaryEvaluationRow } from "../types";
import {
  B2_MONTH_NUMBERS,
  formatCoefficient,
  formatP2Score,
  formatVnd,
  getMonthEntry,
  getScorePillClass,
  readNumericExtra,
} from "../utils/b2Formatters";
import {
  B2_TOGGLEABLE_COLUMNS,
  type B2ColumnOption,
  type B2MonthlyMetricColumnKey,
  type B2ToggleableColumnKey,
} from "./B2ColumnVisibilityControl";

const EMPLOYEE_COL_PX = 216;
const ACTION_COL_PX = 104;

function renderMetricCellValue(
  key: B2MonthlyMetricColumnKey,
  entry: B2MonthScore,
  row: B2SalaryEvaluationRow,
  month: number,
  onEdit: (row: B2SalaryEvaluationRow, month: number) => void,
) {
  switch (key) {
    case "view": {
      const hasEvalLink = typeof entry.evaluationId === "number" && entry.evaluationId > 0;
      if (!hasEvalLink) {
        return (
          <span
            title="Chưa có phiếu đánh giá liên kết"
            className="inline-flex h-7 w-7 items-center justify-center text-secondary/35"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </span>
        );
      }
      return (
        <a
          href={`/p2EvaluationDetail/${entry.evaluationId}`}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          title={`Xem chi tiết phiếu P2 Tháng ${month} (#${entry.evaluationId})`}
          aria-label={`Xem chi tiết phiếu P2 Tháng ${month}`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-blue-vivid transition-colors hover:bg-blue-subtle"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </a>
      );
    }
    case "contractIncome": {
      const v = readNumericExtra(entry.extraData, "total_contract_income");
      return <span className="text-xs tabular-nums text-secondary">{formatVnd(v)}</span>;
    }
    case "baseBonus": {
      const v = readNumericExtra(entry.extraData, "p2_base_monthly_bonus");
      return <span className="text-xs tabular-nums text-secondary">{formatVnd(v)}</span>;
    }
    case "score":
      return (
        <button
          type="button"
          onClick={() => onEdit(row, month)}
          title={`Chỉnh sửa Tháng ${month}`}
          className={`inline-flex min-w-[40px] items-center justify-center rounded-full border px-1.5 py-0.5 text-xs font-bold tabular-nums transition-opacity hover:opacity-85 ${getScorePillClass(entry.totalScore)}`}
        >
          {formatP2Score(entry.totalScore)}
        </button>
      );
    case "coefficient":
      return (
        <span className="text-xs font-semibold tabular-nums text-primary">
          {formatCoefficient(entry.extraData?.p2_coefficient)}
        </span>
      );
    case "standardDays": {
      const v = readNumericExtra(entry.extraData, "standard_working_days");
      return <span className="text-xs tabular-nums text-secondary">{v ?? "—"}</span>;
    }
    case "bonusDays": {
      const v = readNumericExtra(entry.extraData, "bonus_working_days");
      return <span className="text-xs tabular-nums text-secondary">{v ?? "—"}</span>;
    }
    case "proposedAmount": {
      const v = readNumericExtra(entry.extraData, "p2_proposed_amount");
      return (
        <span className="text-xs font-semibold tabular-nums text-primary">{formatVnd(v)}</span>
      );
    }
    case "note":
      return (
        <span
          className="block truncate text-xs text-secondary"
          title={entry.note || undefined}
        >
          {entry.note || "—"}
        </span>
      );
  }
}

function alignClass(align: B2ColumnOption["align"]): string {
  if (align === "right") return "justify-end text-right";
  if (align === "center") return "justify-center text-center";
  return "justify-start text-left";
}

export function B2HorizontalMatrixView({
  rows,
  year,
  visibleColumns,
  isLoading,
  error,
  isUnauthorized,
  onRetry,
  onEdit,
  pagination,
  toolbar,
}: {
  rows: B2SalaryEvaluationRow[];
  year: number;
  visibleColumns: ReadonlySet<B2ToggleableColumnKey>;
  isLoading: boolean;
  error: string | null;
  isUnauthorized: boolean;
  onRetry: () => void;
  onEdit: (row: B2SalaryEvaluationRow, month: number) => void;
  pagination: DataTablePaginationConfig;
  toolbar: React.ReactNode;
}) {
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingSourceRef = useRef<"top" | "body" | null>(null);
  const [scrollContentWidth, setScrollContentWidth] = useState(0);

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

  const monthGroupWidthPx = useMemo(
    () => visibleMetricCols.reduce((sum, col) => sum + col.widthPx, 0),
    [visibleMetricCols],
  );

  const orgColPx = B2_TOGGLEABLE_COLUMNS[0].widthPx;
  const jobColPx = B2_TOGGLEABLE_COLUMNS[1].widthPx;

  const gridTemplateColumns = useMemo(() => {
    const tracks: string[] = [`${EMPLOYEE_COL_PX}px`];
    if (showOrg) tracks.push(`${orgColPx}px`);
    if (showJobTitle) tracks.push(`${jobColPx}px`);
    if (visibleMetricCols.length > 0) {
      for (let m = 0; m < 12; m += 1) {
        for (const col of visibleMetricCols) {
          tracks.push(`${col.widthPx}px`);
        }
      }
    }
    tracks.push(`${ACTION_COL_PX}px`);
    return tracks.join(" ");
  }, [jobColPx, orgColPx, showJobTitle, showOrg, visibleMetricCols]);

  const totalMinWidthPx = useMemo(() => {
    let sum = EMPLOYEE_COL_PX + ACTION_COL_PX;
    if (showOrg) sum += orgColPx;
    if (showJobTitle) sum += jobColPx;
    sum += monthGroupWidthPx * 12;
    return sum;
  }, [jobColPx, monthGroupWidthPx, orgColPx, showJobTitle, showOrg]);

  const groupHeaderTemplateColumns = useMemo(() => {
    const tracks: string[] = [`${EMPLOYEE_COL_PX}px`];
    if (showOrg) tracks.push(`${orgColPx}px`);
    if (showJobTitle) tracks.push(`${jobColPx}px`);
    if (visibleMetricCols.length > 0) {
      for (let m = 0; m < 12; m += 1) {
        tracks.push(`${monthGroupWidthPx}px`);
      }
    }
    tracks.push(`${ACTION_COL_PX}px`);
    return tracks.join(" ");
  }, [jobColPx, monthGroupWidthPx, orgColPx, showJobTitle, showOrg, visibleMetricCols.length]);

  useDragScrollX(bodyScrollRef, {
    rebindKey: `${rows.length}-${totalMinWidthPx}-${isLoading}-${Boolean(error)}`,
  });

  useEffect(() => {
    const bodyEl = bodyScrollRef.current;
    if (!bodyEl) {
      setScrollContentWidth(0);
      return;
    }

    const measure = () => {
      const overflowing = bodyEl.scrollWidth > bodyEl.clientWidth + 2;
      setScrollContentWidth(overflowing ? bodyEl.scrollWidth : 0);
      if (topScrollRef.current) {
        topScrollRef.current.scrollLeft = bodyEl.scrollLeft;
      }
    };

    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(bodyEl);
    window.addEventListener("resize", measure);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [rows.length, totalMinWidthPx]);

  const handleTopScroll = () => {
    if (syncingSourceRef.current === "body") return;
    const topEl = topScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    if (!topEl || !bodyEl) return;
    syncingSourceRef.current = "top";
    bodyEl.scrollLeft = topEl.scrollLeft;
    window.requestAnimationFrame(() => {
      if (syncingSourceRef.current === "top") syncingSourceRef.current = null;
    });
  };

  const handleBodyScroll = () => {
    if (syncingSourceRef.current === "top") return;
    const topEl = topScrollRef.current;
    const bodyEl = bodyScrollRef.current;
    if (!topEl || !bodyEl) return;
    syncingSourceRef.current = "body";
    topEl.scrollLeft = bodyEl.scrollLeft;
    window.requestAnimationFrame(() => {
      if (syncingSourceRef.current === "body") syncingSourceRef.current = null;
    });
  };

  return (
    <div className="flex flex-col rounded-2xl border border-border bg-surface shadow-xs">
      <div className="relative z-30 rounded-t-2xl border-b border-border bg-surface px-4 py-1">
        {toolbar}
      </div>

      {isLoading ? (
        <div className="p-4">
          <TableSkeleton rows={8} columns={8} />
        </div>
      ) : error ? (
        <div className="p-4">
          <InlineErrorBanner
            message={error}
            isUnauthorized={isUnauthorized}
            loginNextPath="/b2-salary-evaluation"
            onRetry={onRetry}
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-8">
          <AppEmptyState
            title="Chưa có dữ liệu lương P2"
            description="Thử thay đổi năm, công ty, phòng ban hoặc từ khóa tìm kiếm."
          />
        </div>
      ) : (
        <div className="flex flex-col">
          {/* Thanh cuộn ngang đồng bộ ở đỉnh bảng — kéo ngang ngay không cần cuộn xuống đáy */}
          {scrollContentWidth > 0 ? (
            <div
              ref={topScrollRef}
              onScroll={handleTopScroll}
              aria-label="Thanh cuộn ngang phía trên bảng lương P2"
              className="w-full overflow-x-auto overflow-y-hidden border-b border-border bg-muted/40"
            >
              <div style={{ width: `${scrollContentWidth}px`, height: "1px" }} />
            </div>
          ) : null}

          <div
            ref={bodyScrollRef}
            onScroll={handleBodyScroll}
            className="w-full overflow-x-auto overscroll-x-contain [contain:layout_style]"
          >
            <div
              role="table"
              aria-label={`Bảng đánh giá lương P2 năm ${year} theo 12 tháng`}
              style={{ minWidth: `${totalMinWidthPx}px` }}
            >
            {/* 2-tier grouped header */}
            <div role="rowgroup" className="border-b border-border bg-muted/70">
              {/* Tier 1: Month group banners */}
              {visibleMetricCols.length > 0 ? (
                <div
                  role="row"
                  className="grid border-b border-border text-xs font-bold text-primary"
                  style={{ gridTemplateColumns: groupHeaderTemplateColumns }}
                >
                  <div
                    role="columnheader"
                    className="flex items-center border-r border-border bg-muted px-3 py-2 text-[11px] uppercase tracking-wide text-secondary md:sticky md:left-0 md:z-20"
                  >
                    Nhân sự
                  </div>
                  {showOrg ? (
                    <div
                      role="columnheader"
                      className="flex items-center border-r border-border px-3 py-2 text-[11px] uppercase tracking-wide text-secondary"
                    >
                      Đơn vị / Phòng ban
                    </div>
                  ) : null}
                  {showJobTitle ? (
                    <div
                      role="columnheader"
                      className="flex items-center border-r border-border px-3 py-2 text-[11px] uppercase tracking-wide text-secondary"
                    >
                      Chức danh
                    </div>
                  ) : null}
                  {B2_MONTH_NUMBERS.map((m) => (
                    <div
                      key={`mh-${m}`}
                      role="columnheader"
                      className={`flex items-center justify-center border-r border-border px-2 py-1.5 text-xs font-bold ${
                        m % 2 === 1
                          ? "bg-blue-subtle/55 text-blue-vivid"
                          : "bg-muted/90 text-primary"
                      }`}
                    >
                      Tháng {m}/{year}
                    </div>
                  ))}
                  <div
                    role="columnheader"
                    className="flex items-center justify-center border-l border-border bg-muted px-2 py-2 text-[11px] uppercase tracking-wide text-secondary md:sticky md:right-0 md:z-20"
                  >
                    Thao tác
                  </div>
                </div>
              ) : null}

              {/* Tier 2: Per-month sub-columns */}
              <div
                role="row"
                className="grid text-[11px] font-semibold uppercase tracking-wide text-secondary"
                style={{ gridTemplateColumns }}
              >
                <div
                  role="columnheader"
                  className="flex items-center border-r border-border bg-muted px-3 py-2 md:sticky md:left-0 md:z-20"
                >
                  {visibleMetricCols.length === 0 ? "Nhân sự" : "Họ tên · Mã NV"}
                </div>
                {showOrg ? (
                  <div
                    role="columnheader"
                    className="flex items-center border-r border-border px-3 py-2"
                  >
                    {visibleMetricCols.length === 0 ? "Đơn vị / Phòng ban" : ""}
                  </div>
                ) : null}
                {showJobTitle ? (
                  <div
                    role="columnheader"
                    className="flex items-center border-r border-border px-3 py-2"
                  >
                    {visibleMetricCols.length === 0 ? "Chức danh" : ""}
                  </div>
                ) : null}

                {visibleMetricCols.length > 0
                  ? B2_MONTH_NUMBERS.map((m) =>
                      visibleMetricCols.map((col, idx) => (
                        <div
                          key={`sub-${m}-${col.key}`}
                          role="columnheader"
                          className={`flex items-center px-2 py-2 ${alignClass(col.align)} ${
                            idx === visibleMetricCols.length - 1
                              ? "border-r border-border"
                              : "border-r border-border/40"
                          } ${m % 2 === 1 ? "bg-blue-subtle/20" : ""}`}
                        >
                          <span className="truncate" title={col.label}>
                            {col.shortLabel}
                          </span>
                        </div>
                      )),
                    )
                  : null}

                <div
                  role="columnheader"
                  className="flex items-center justify-center border-l border-border bg-muted px-2 py-2 md:sticky md:right-0 md:z-20"
                >
                  {visibleMetricCols.length === 0 ? "Thao tác" : ""}
                </div>
              </div>
            </div>

            {/* Body rows */}
            <div role="rowgroup" className="divide-y divide-border">
              {rows.map((row) => {
                const defaultMonth =
                  row.months.find((entry) => entry.totalScore !== null)?.month ?? 1;

                return (
                  <div
                    key={row.userOrganizationId}
                    role="row"
                    className="group grid items-center bg-surface text-sm hover:bg-muted/35"
                    style={{ gridTemplateColumns }}
                  >
                    {/* Sticky left employee cell */}
                    <div
                      role="cell"
                      className="flex h-full items-center border-r border-border bg-surface px-3 py-2.5 group-hover:bg-muted/35 md:sticky md:left-0 md:z-10"
                    >
                      <UserIdentityCell name={row.employeeName} code={row.systemCode || "—"} />
                    </div>

                    {showOrg ? (
                      <div
                        role="cell"
                        className="flex h-full min-w-0 flex-col justify-center gap-0.5 border-r border-border px-3 py-2"
                      >
                        <CompanyChip
                          companyCode={row.companyCode}
                          companyName={row.companyName}
                        />
                        <span
                          className="truncate text-xs text-secondary"
                          title={row.departmentName ?? undefined}
                        >
                          {row.departmentName || "—"}
                        </span>
                      </div>
                    ) : null}

                    {showJobTitle ? (
                      <div
                        role="cell"
                        className="flex h-full min-w-0 items-center border-r border-border px-3 py-2"
                      >
                        <span
                          className="line-clamp-2 text-xs text-primary"
                          title={row.jobTitle ?? undefined}
                        >
                          {row.jobTitle || "—"}
                        </span>
                      </div>
                    ) : null}

                    {/* 12 months × visible metric sub-columns */}
                    {visibleMetricCols.length > 0
                      ? B2_MONTH_NUMBERS.map((m) => {
                          const entry = getMonthEntry(row, m);
                          return visibleMetricCols.map((col, idx) => (
                            <div
                              key={`cell-${row.userOrganizationId}-${m}-${col.key}`}
                              role="cell"
                              onDoubleClick={() => onEdit(row, m)}
                              className={`flex h-full min-w-0 items-center px-2 py-2 ${alignClass(col.align)} ${
                                idx === visibleMetricCols.length - 1
                                  ? "border-r border-border"
                                  : "border-r border-border/35"
                              } ${m % 2 === 1 ? "bg-blue-subtle/10" : ""}`}
                            >
                              {renderMetricCellValue(col.key, entry, row, m, onEdit)}
                            </div>
                          ));
                        })
                      : null}

                    {/* Sticky right actions cell */}
                    <div
                      role="cell"
                      className="flex h-full items-center justify-center border-l border-border bg-surface px-2 py-2 group-hover:bg-muted/35 md:sticky md:right-0 md:z-10"
                    >
                      <AppButton
                        label="Sửa"
                        variant="secondary"
                        size="sm"
                        icon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => onEdit(row, defaultMonth)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          </div>
        </div>
      )}

      {!error && !isLoading && pagination.totalItems > 0 ? (
        <div className="rounded-b-2xl border-t border-border bg-surface px-4 py-2.5">
          <AppPagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            pageSizeOptions={pagination.pageSizeOptions}
            onPageChange={pagination.onPageChange}
            onPageSizeChange={pagination.onPageSizeChange}
            itemLabel={pagination.itemLabel}
          />
        </div>
      ) : null}
    </div>
  );
}
