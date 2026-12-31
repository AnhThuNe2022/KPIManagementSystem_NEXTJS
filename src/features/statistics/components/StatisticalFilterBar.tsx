"use client";

import React from "react";
import { Info, RotateCcw } from "lucide-react";
import {
  AppButton,
  AppMultiSelect,
  AppSelect,
  InlineErrorBanner,
  type SelectOption,
} from "@/components/ds";

interface StatisticalFilterBarProps {
  typeOptions: SelectOption[];
  periodOptions: SelectOption[];
  companyOptions: SelectOption[];
  selectedTypeId: string;
  selectedPeriodId: string;
  selectedCompanyIds: string[];
  selectedTypeName?: string | null;
  lookupBusy: boolean;
  periodsBusy: boolean;
  companiesBusy?: boolean;
  isDefaultFilterState: boolean;
  noOpenPeriods: boolean;
  errorMessage: string;
  onTypeChange: (value: string) => void;
  onPeriodChange: (value: string) => void;
  onCompanyIdsChange: (values: string[]) => void;
  onReset: () => void;
  onRetry: () => void;
}

export function StatisticalFilterBar({
  typeOptions,
  periodOptions,
  companyOptions,
  selectedTypeId,
  selectedPeriodId,
  selectedCompanyIds,
  selectedTypeName,
  lookupBusy,
  periodsBusy,
  companiesBusy = false,
  isDefaultFilterState,
  noOpenPeriods,
  errorMessage,
  onTypeChange,
  onPeriodChange,
  onCompanyIdsChange,
  onReset,
  onRetry,
}: StatisticalFilterBarProps) {
  return (
    <section
      aria-label="Bộ lọc thống kê KPI"
      className="ds-stats-card flex flex-col gap-3 p-3.5 sm:p-4"
    >
      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1.3fr)_minmax(0,1.35fr)_auto]">
        <AppSelect
          label="Loại đánh giá"
          placeholder="Chọn loại đánh giá"
          options={typeOptions}
          value={selectedTypeId}
          hasClear={false}
          isRequired
          isDisabled={lookupBusy || typeOptions.length === 0}
          onChange={onTypeChange}
        />

        <AppSelect
          label="Kỳ đánh giá (đang mở)"
          placeholder={periodOptions.length ? "Chọn kỳ đánh giá" : "Không có kỳ đang mở"}
          options={periodOptions}
          value={selectedPeriodId}
          hasClear={false}
          isDisabled={!selectedTypeId || lookupBusy || periodsBusy || periodOptions.length === 0}
          onChange={onPeriodChange}
        />

        <AppMultiSelect
          label="Công ty / Đơn vị"
          placeholder={
            companiesBusy
              ? "Đang tải công ty..."
              : companyOptions.length > 0
                ? "Tất cả công ty"
                : "Chưa có dữ liệu công ty"
          }
          options={companyOptions}
          value={selectedCompanyIds}
          isLoading={companiesBusy}
          isDisabled={lookupBusy || companiesBusy || companyOptions.length === 0}
          onChange={onCompanyIdsChange}
        />

        <div className="flex justify-end">
          <AppButton
            label="Đặt lại"
            variant="secondary"
            size="md"
            icon={<RotateCcw className="h-3.5 w-3.5" />}
            isDisabled={lookupBusy || periodsBusy || isDefaultFilterState}
            onClick={onReset}
          />
        </div>
      </div>

      {errorMessage ? (
        <InlineErrorBanner message={errorMessage} onRetry={onRetry} />
      ) : noOpenPeriods ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-blue-ring bg-blue-subtle px-3.5 py-2.5 text-xs font-medium text-blue-vivid"
        >
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Loại đánh giá <strong>&ldquo;{selectedTypeName}&rdquo;</strong> hiện chưa có kỳ đánh
            giá nào đang mở.
          </span>
        </div>
      ) : null}
    </section>
  );
}
