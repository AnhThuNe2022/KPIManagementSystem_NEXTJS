"use client";

import React, { useEffect, useState } from "react";
import { AppMultiSelect, FormDialog, TagBadge, useAppToast } from "@/components/ds";
import { getErrorMessage } from "@/lib/http/request";
import { b2SalaryApi } from "../services/b2SalaryApi";
import type { B2SalaryFilters } from "../types";
import { B2_MONTH_OPTIONS } from "../utils/b2Formatters";

function useExportMonths(isOpen: boolean, defaultMonth: number) {
  const [months, setMonths] = useState([String(defaultMonth)]);
  useEffect(() => {
    if (isOpen) setMonths([String(defaultMonth)]);
  }, [defaultMonth, isOpen]);
  return { months, setMonths };
}

export function B2SummaryExportDialog({
  isOpen,
  onOpenChange,
  filters,
  defaultMonth,
  companyLabel,
  departmentLabel,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  filters: B2SalaryFilters;
  defaultMonth: number;
  companyLabel?: string;
  departmentLabel?: string;
}) {
  const showToast = useAppToast();
  const { months, setMonths } = useExportMonths(isOpen, defaultMonth);
  const [isExporting, setIsExporting] = useState(false);

  const handleSubmit = async () => {
    if (!months.length || isExporting) return;
    setIsExporting(true);
    const pending = [...months];
    try {
      for (const month of months) {
        await b2SalaryApi.exportSummaryExcel(filters, Number(month));
        pending.shift();
      }
      showToast("success", `Đã yêu cầu tải ${months.length} file Excel tổng hợp.`);
      onOpenChange(false);
    } catch (cause) {
      setMonths(pending);
      showToast("error", getErrorMessage(cause, `Không thể xuất file tổng hợp tháng ${pending[0]}.`));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <FormDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Xuất file tổng hợp lương P2"
      width={460}
      isSubmitting={isExporting}
      submitLabel={months.length > 1 ? `Tải ${months.length} file Excel` : "Tải file tổng hợp"}
      submitDisabled={!months.length}
      onSubmit={() => void handleSubmit()}
    >
      <div className="flex flex-col gap-3">
        <AppMultiSelect
          label="Chọn tháng tổng hợp"
          value={months}
          onChange={setMonths}
          options={B2_MONTH_OPTIONS}
          selectAllLabel="Chọn tất cả tháng"
          placeholder="Chọn tháng"
          description={months.length > 1 ? "Mỗi tháng tải một file Excel riêng." : undefined}
          isRequired
          isDisabled={isExporting}
        />
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-xs text-secondary">
          <span className="font-semibold text-primary">Phạm vi lọc:</span>
          <TagBadge tone="blue" label={`Năm ${filters.year}`} />
          {companyLabel ? <TagBadge tone="neutral" label={companyLabel} /> : null}
          {departmentLabel ? <TagBadge tone="neutral" label={departmentLabel} /> : null}
          {filters.keyword.trim() ? (
            <TagBadge tone="neutral" label={`Từ khóa: ${filters.keyword.trim()}`} />
          ) : null}
        </div>
      </div>
    </FormDialog>
  );
}

export function B2ZipExportDialog({
  isOpen,
  onOpenChange,
  filters,
  defaultMonth,
  companyLabel,
  departmentLabel,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  filters: B2SalaryFilters;
  defaultMonth: number;
  companyLabel?: string;
  departmentLabel?: string;
}) {
  const showToast = useAppToast();
  const { months, setMonths } = useExportMonths(isOpen, defaultMonth);
  const [isExporting, setIsExporting] = useState(false);

  const selectedMonths = months
    .map(Number)
    .filter((m) => Number.isInteger(m) && m >= 1 && m <= 12)
    .sort((a, b) => a - b);

  const handleSubmit = async () => {
    if (selectedMonths.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const filename = await b2SalaryApi.exportIndividualEvaluations(filters, selectedMonths);
      showToast(
        "success",
        `Đã tải xuống ${filename} (${selectedMonths.length} tháng đã chọn).`,
      );
      onOpenChange(false);
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Không thể xuất file đánh giá (ZIP)."));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <FormDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Xuất file đánh giá P2 (ZIP)"
      width={480}
      isSubmitting={isExporting}
      submitLabel={
        selectedMonths.length > 0 ? `Xuất ZIP (${selectedMonths.length} tháng)` : "Xuất ZIP"
      }
      submitDisabled={selectedMonths.length === 0}
      onSubmit={() => void handleSubmit()}
    >
      <div className="flex flex-col gap-3">
        <AppMultiSelect
          label="Phạm vi tháng cần xuất"
          value={months}
          onChange={setMonths}
          options={B2_MONTH_OPTIONS}
          selectAllLabel="Chọn tất cả tháng"
          placeholder="Chọn tháng"
          isRequired
          isDisabled={isExporting}
        />

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-xs text-secondary">
          <span className="font-semibold text-primary">Phạm vi lọc:</span>
          <TagBadge tone="blue" label={`Năm ${filters.year}`} />
          {companyLabel ? <TagBadge tone="neutral" label={companyLabel} /> : null}
          {departmentLabel ? <TagBadge tone="neutral" label={departmentLabel} /> : null}
          {filters.keyword.trim() ? (
            <TagBadge tone="neutral" label={`Từ khóa: ${filters.keyword.trim()}`} />
          ) : null}
        </div>
      </div>
    </FormDialog>
  );
}
