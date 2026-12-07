"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  AppButton,
  AppSelect,
  AppTextInput,
  DataTable,
  FilterBar,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
} from "@/components/ds";
import { useKpiReportsState } from "../hooks/useKpiReportsState";
import { buildKpiReportColumns } from "./KpiReportColumns";
import { KpiReportDetailDialog } from "./KpiReportDetailDialog";
import { KpiReportSummaryStrip } from "./KpiReportSummaryStrip";

export function HrKpiReportsView() {
  const vm = useKpiReportsState();
  const { companyByCodeOrId, setSelectedRow, setDraftFilters, setPage, setPageSize } = vm;

  const columns = useMemo(
    () => buildKpiReportColumns(companyByCodeOrId, setSelectedRow),
    [companyByCodeOrId, setSelectedRow],
  );

  const exporting = vm.exportState === "loading";

  return (
    <PageFrame>
      <PageHeader
        artwork="summary"
        contextDomain="BÁO CÁO KPI"
        title="Báo cáo KPI nhân sự"
        description={vm.scopeSummary}
        icon={<BarChart3 className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              label={
                vm.exportState === "loading"
                  ? "Đang xuất…"
                  : vm.exportState === "complete"
                    ? "Đã xuất"
                    : "Xuất Excel"
              }
              variant={!vm.error && vm.total && vm.total > 0 ? "primary" : "secondary"}
              size="sm"
              icon={
                vm.exportState === "complete" ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Download className="h-4 w-4" />
                )
              }
              isLoading={exporting}
              isDisabled={vm.loading || Boolean(vm.error) || !vm.total || exporting}
              onClick={vm.handleExportExcel}
            />
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className={`h-4 w-4 ${vm.loading ? "animate-spin" : ""}`} />}
              isDisabled={vm.loading || vm.lookupBusy}
              onClick={vm.handleRefresh}
            />
          </div>
        }
      />

      {vm.lookupError ? (
        <InlineErrorBanner
          title="Chưa tải đủ dữ liệu bộ lọc"
          message={vm.lookupError}
          onRetry={vm.handleRetryLookup}
        />
      ) : null}

      <FilterBar
        primaryControls={
          <>
            <div className="w-full sm:min-w-[165px] sm:flex-[1.3]">
              <AppSelect
                label="Loại đánh giá"
                placeholder="Chọn loại đánh giá"
                options={vm.typeSelectOptions}
                value={vm.draftFilters.evaluationTypeId}
                isRequired
                hasClear={false}
                isDisabled={vm.lookupBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    evaluationTypeId: value,
                    periodType: value ? prev.periodType : "",
                    fromValue: value ? prev.fromValue : "",
                    toValue: value ? prev.toValue : "",
                  }))
                }
              />
            </div>
            <div className="w-full sm:w-[140px]">
              <AppSelect
                label="Bản đánh giá theo"
                placeholder="Tất cả"
                options={vm.periodTypeOptions}
                value={vm.draftFilters.periodType}
                isDisabled={!vm.draftFilters.evaluationTypeId || vm.supportBusy}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    periodType: value,
                    fromValue: "",
                    toValue: "",
                  }))
                }
              />
            </div>
            <div className="w-full sm:w-[130px]">
              <AppSelect
                label="Từ"
                placeholder="Từ mốc"
                options={vm.periodRangeOptions}
                value={vm.draftFilters.fromValue}
                isDisabled={!vm.draftFilters.periodType || vm.supportBusy}
                error={vm.invalidRange ? "Mốc Từ lớn hơn mốc Đến" : undefined}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, fromValue: value }))
                }
              />
            </div>
            <div className="w-full sm:w-[130px]">
              <AppSelect
                label="Đến"
                placeholder="Đến mốc"
                options={vm.periodRangeOptions}
                value={vm.draftFilters.toValue}
                isDisabled={!vm.draftFilters.periodType || vm.supportBusy}
                error={vm.invalidRange ? "Mốc Đến nhỏ hơn mốc Từ" : undefined}
                onChange={(value) =>
                  setDraftFilters((prev) => ({ ...prev, toValue: value }))
                }
              />
            </div>
          </>
        }
        advancedControls={
          <>
            <AppTextInput
              label="Tìm kiếm nhân sự"
              placeholder="Tên nhân viên hoặc Mã HT…"
              value={vm.draftFilters.keyword}
              startIcon="search"
              hasClear
              onEnter={vm.handleApplyFilters}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, keyword: value }))}
            />
            <AppSelect
              label="Công ty"
              placeholder="Tất cả công ty"
              options={vm.companySelectOptions}
              value={vm.draftFilters.companyId}
              isDisabled={vm.lookupBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  companyId: value,
                  departmentId: "",
                }))
              }
            />
            <AppSelect
              label="Phòng ban"
              placeholder={
                vm.draftFilters.companyId ? "Tất cả phòng ban" : "Chọn công ty trước"
              }
              options={vm.departmentSelectOptions}
              value={vm.draftFilters.departmentId}
              isDisabled={!vm.draftFilters.companyId || vm.deptBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, departmentId: value }))
              }
            />
            <AppSelect
              label="Chức vụ"
              placeholder="Tất cả chức vụ"
              options={vm.jobSelectOptions}
              value={vm.draftFilters.jobPositionId}
              isDisabled={vm.lookupBusy}
              onChange={(value) =>
                setDraftFilters((prev) => ({ ...prev, jobPositionId: value }))
              }
            />
          </>
        }
        defaultAdvancedOpen={false}
        advancedActiveCount={vm.advancedActiveCount}
        chips={vm.activeChips}
        onApply={vm.handleApplyFilters}
        onReset={
          vm.hasSecondaryFilters ||
          vm.hasAppliedSecondaryFilters ||
          vm.draftFilters.evaluationTypeId !== vm.defaultTypeId ||
          vm.appliedFilters.evaluationTypeId !== vm.defaultTypeId
            ? vm.handleResetFilters
            : undefined
        }
        applyLabel="Lọc"
        isDirty={vm.hasPendingChanges}
        isApplyDisabled={
          vm.invalidRange ||
          vm.supportBusy ||
          !vm.draftFilters.evaluationTypeId ||
          !vm.draftSupport
        }
      />

      {vm.invalidRange ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-error bg-error-muted px-4 py-2 text-sm text-error"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mốc <strong>Từ ({vm.draftFilters.fromValue})</strong> không được lớn hơn mốc{" "}
            <strong>Đến ({vm.draftFilters.toValue})</strong>.
          </span>
        </div>
      ) : null}

      <DataTable
        data={vm.rows}
        columns={columns}
        idKey="_rowKey"
        isLoading={vm.loading}
        error={vm.error || null}
        isUnauthorized={vm.isUnauthorized}
        loginNextPath="/hr/reports"
        onRetry={vm.handleRefresh}
        headerSlot={
          <KpiReportSummaryStrip
            total={vm.total}
            itemCount={vm.items.length}
            avgScore={vm.pageMetrics.avgScore}
            avgCount={vm.pageMetrics.avgCount}
            uniqueUnits={vm.pageMetrics.uniqueUnits}
            pageAvgScoreTier={vm.pageAvgScoreTier}
            hasPendingChanges={vm.hasPendingChanges}
            scopeSummary={vm.scopeSummary}
          />
        }
        emptyTitle="Không có dữ liệu phù hợp"
        emptyDescription={
          vm.appliedFilters.evaluationTypeId
            ? "Không tìm thấy bản ghi KPI nào khớp bộ lọc hiện tại. Hãy nới rộng khoảng thời gian hoặc xóa bớt điều kiện lọc."
            : "Hãy chọn một loại đánh giá ở thanh bộ lọc phía trên để xem báo cáo."
        }
        emptyActions={
          vm.hasSecondaryFilters || vm.hasAppliedSecondaryFilters ? (
            <AppButton
              label="Xóa lọc"
              variant="secondary"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={vm.handleResetFilters}
            />
          ) : undefined
        }
        pagination={
          vm.total !== null && vm.total > 0
            ? {
                page: vm.page,
                pageSize: vm.pageSize,
                totalItems: vm.total,
                pageSizeOptions: [10, 20, 50, 100],
                itemLabel: "nhân sự",
                onPageChange: setPage,
                onPageSizeChange: (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                },
              }
            : undefined
        }
      />

      {vm.selectedRow ? (
        <KpiReportDetailDialog
          row={vm.selectedRow}
          filters={vm.appliedFilterPayload}
          companyFullName={vm.selectedCompanyFullName}
          scopeSummary={vm.scopeSummary}
          onClose={() => setSelectedRow(null)}
        />
      ) : null}
    </PageFrame>
  );
}
