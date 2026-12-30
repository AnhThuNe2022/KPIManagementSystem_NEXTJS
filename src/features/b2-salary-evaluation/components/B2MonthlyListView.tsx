"use client";

import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight, Eye, Pencil } from "lucide-react";
import {
  AppButton,
  AppSelect,
  CompanyChip,
  DataTable,
  UserIdentityCell,
  pixel,
  proportional,
  type DataTablePaginationConfig,
  type TableColumn,
} from "@/components/ds";
import type { B2SalaryEvaluationRow } from "../types";
import {
  B2_MONTH_OPTIONS,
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

function mapTableAlign(align: B2ColumnOption["align"]): "start" | "center" | "end" {
  if (align === "right") return "end";
  if (align === "center") return "center";
  return "start";
}

export function B2MonthlyListView({
  rows,
  year,
  month,
  onMonthChange,
  visibleColumns,
  isLoading,
  error,
  isUnauthorized,
  onRetry,
  onEdit,
  pagination,
  renderToolbar,
}: {
  rows: B2SalaryEvaluationRow[];
  year: number;
  month: number;
  onMonthChange: (month: number) => void;
  visibleColumns: ReadonlySet<B2ToggleableColumnKey>;
  isLoading: boolean;
  error: string | null;
  isUnauthorized: boolean;
  onRetry: () => void;
  onEdit: (row: B2SalaryEvaluationRow, month: number) => void;
  pagination: DataTablePaginationConfig;
  renderToolbar?: (monthlyControls: React.ReactNode) => React.ReactNode;
}) {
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

  const columns = useMemo<TableColumn<B2SalaryEvaluationRow>[]>(() => {
    const list: TableColumn<B2SalaryEvaluationRow>[] = [
      {
        key: "employee",
        header: "Nhân sự",
        width: proportional(1.4, { minWidth: 190 }),
        renderCell: (row) => (
          <UserIdentityCell name={row.employeeName} code={row.systemCode || "—"} />
        ),
      },
    ];

    if (showOrg) {
      list.push({
        key: "org",
        header: "Đơn vị / Phòng ban",
        width: proportional(1.2, { minWidth: 168 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <CompanyChip companyCode={row.companyCode} companyName={row.companyName} />
            <span
              className="truncate text-xs text-secondary"
              title={row.departmentName ?? undefined}
            >
              {row.departmentName || "—"}
            </span>
          </div>
        ),
      });
    }

    if (showJobTitle) {
      list.push({
        key: "jobTitle",
        header: "Chức danh",
        width: proportional(0.95, { minWidth: 136 }),
        renderCell: (row) => (
          <span
            className="line-clamp-2 text-xs text-primary"
            title={row.jobTitle ?? undefined}
          >
            {row.jobTitle || "—"}
          </span>
        ),
      });
    }

    for (const col of visibleMetricCols) {
      const colAlign = mapTableAlign(col.align);
      list.push({
        key: `month-${col.key}`,
        header: col.shortLabel,
        headerIcon: false,
        align: colAlign,
        width:
          col.key === "note"
            ? proportional(1.1, { minWidth: 150 })
            : pixel(Math.max(col.widthPx + 12, 84)),
        renderCell: (row) => {
          const entry = getMonthEntry(row, month);
          const extra = entry.extraData ?? {};
          switch (col.key) {
            case "view": {
              const hasEvalLink =
                typeof entry.evaluationId === "number" && entry.evaluationId > 0;
              return hasEvalLink ? (
                <a
                  href={`/p2EvaluationDetail/${entry.evaluationId}`}
                  target="_blank"
                  rel="noreferrer"
                  title={`Xem chi tiết phiếu P2 Tháng ${month}/${year} (#${entry.evaluationId})`}
                  aria-label={`Xem chi tiết phiếu P2 Tháng ${month}`}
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
              );
            }
            case "contractIncome":
              return (
                <span className="text-xs tabular-nums text-secondary">
                  {formatVnd(readNumericExtra(extra, "total_contract_income"))}
                </span>
              );
            case "baseBonus":
              return (
                <span className="text-xs tabular-nums text-secondary">
                  {formatVnd(readNumericExtra(extra, "p2_base_monthly_bonus"))}
                </span>
              );
            case "score":
              return (
                <button
                  type="button"
                  onClick={() => onEdit(row, month)}
                  title={`Chỉnh sửa Tháng ${month}/${year}`}
                  className={`inline-flex min-w-[44px] cursor-pointer items-center justify-center rounded-full border px-2 py-0.5 text-xs font-bold tabular-nums transition-opacity hover:opacity-85 ${getScorePillClass(entry.totalScore)}`}
                >
                  {formatP2Score(entry.totalScore)}
                </button>
              );
            case "coefficient":
              return (
                <span className="text-xs font-semibold tabular-nums text-primary">
                  {formatCoefficient(extra.p2_coefficient)}
                </span>
              );
            case "standardDays":
              return (
                <span className="text-xs tabular-nums text-secondary">
                  {readNumericExtra(extra, "standard_working_days") ?? "—"}
                </span>
              );
            case "bonusDays":
              return (
                <span className="text-xs tabular-nums text-secondary">
                  {readNumericExtra(extra, "bonus_working_days") ?? "—"}
                </span>
              );
            case "proposedAmount":
              return (
                <span className="text-xs font-semibold tabular-nums text-primary">
                  {formatVnd(readNumericExtra(extra, "p2_proposed_amount"))}
                </span>
              );
            case "note":
              return (
                <span
                  className="line-clamp-2 text-xs text-secondary"
                  title={entry.note || undefined}
                >
                  {entry.note || "—"}
                </span>
              );
          }
        },
      });
    }

    list.push({
      key: "actions",
      header: "Thao tác",
      headerIcon: false,
      align: "end",
      width: pixel(104),
      renderCell: (row) => (
        <AppButton
          label="Sửa"
          variant="secondary"
          size="sm"
          icon={<Pencil className="h-3.5 w-3.5" />}
          onClick={() => onEdit(row, month)}
        />
      ),
    });

    return list;
  }, [month, onEdit, showJobTitle, showOrg, visibleMetricCols, year]);

  const monthlyControls = (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Tháng trước"
        title="Tháng trước"
        disabled={month <= 1 || isLoading}
        onClick={() => onMonthChange(Math.max(1, month - 1))}
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:border-accent hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="w-[126px]">
        <AppSelect
          label="Chọn tháng"
          isLabelHidden
          size="sm"
          value={String(month)}
          onChange={(val) => {
            const nextMonth = Number(val);
            if (Number.isInteger(nextMonth) && nextMonth >= 1 && nextMonth <= 12) {
              onMonthChange(nextMonth);
            }
          }}
          options={B2_MONTH_OPTIONS}
          hasClear={false}
          hasSearch={false}
        />
      </div>
      <button
        type="button"
        aria-label="Tháng sau"
        title="Tháng sau"
        disabled={month >= 12 || isLoading}
        onClick={() => onMonthChange(Math.min(12, month + 1))}
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:border-accent hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <DataTable
      data={rows}
      columns={columns}
      idKey={(row) => String(row.userOrganizationId)}
      density="balanced"
      hasTopScrollbar
      isLoading={isLoading}
      error={error}
      isUnauthorized={isUnauthorized}
      loginNextPath="/b2-salary-evaluation"
      onRetry={onRetry}
      emptyTitle={`Chưa có dữ liệu lương P2 Tháng ${month}/${year}`}
      emptyDescription="Thử chuyển sang tháng khác hoặc thay đổi năm, công ty, phòng ban, từ khóa tìm kiếm."
      headerSlot={renderToolbar ? renderToolbar(monthlyControls) : undefined}
      pagination={pagination}
    />
  );
}
