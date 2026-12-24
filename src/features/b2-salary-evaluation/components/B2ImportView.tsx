"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  AppButton,
  AppSearchInput,
  AppSelect,
  ConfirmDialog,
  DataTable,
  InlineErrorBanner,
  PageFrame,
  PageHeader,
  StatusFilterTabs,
  useAppToast,
} from "@/components/ds";
import { normalizeVietnamese } from "@/lib/format/formatters";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { b2SalaryApi } from "../services/b2SalaryApi";
import type { B2ImportPreviewResponse, B2SalaryFilters } from "../types";
import { buildB2YearOptions } from "../utils/b2Formatters";
import { buildImportColumns } from "./B2ImportColumns";

export function B2ImportView({
  onBack,
  filters,
  onImported,
}: {
  onBack: () => void;
  filters: B2SalaryFilters;
  onImported: () => void;
}) {
  const defaultYear = filters.year;
  const showToast = useAppToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCtrlRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [importYear, setImportYear] = useState(String(defaultYear));
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<B2ImportPreviewResponse | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("ALL");
  const [keyword, setKeyword] = useState("");
  const [dragging, setDragging] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [isExportingPreview, setIsExportingPreview] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const yearOptions = useMemo(() => buildB2YearOptions(), []);

  const cleanupSession = useCallback((sessionId: string | null) => {
    if (!sessionId) return;
    if (sessionIdRef.current === sessionId) {
      sessionIdRef.current = null;
    }
    void b2SalaryApi.clearImportPreview(sessionId).catch(() => {});
  }, []);

  useEffect(
    () => () => {
      previewCtrlRef.current?.abort();
      cleanupSession(sessionIdRef.current);
    },
    [cleanupSession],
  );

  const runPreview = useCallback(
    async (file: File, yearNum: number) => {
      previewCtrlRef.current?.abort();
      cleanupSession(sessionIdRef.current);
      const ctrl = new AbortController();
      previewCtrlRef.current = ctrl;

      setSelectedFile(file);
      setKeyword("");
      setPage(1);
      setPreview(null);
      setPreviewError(null);
      setSelectedKeys(new Set());
      setIsPreviewLoading(true);

      try {
        const res = await b2SalaryApi.previewImport(yearNum, file, ctrl.signal);
        if (ctrl.signal.aborted) {
          cleanupSession(res.sessionId);
          return;
        }
        sessionIdRef.current = res.sessionId;
        setPreview(res);
        const defaultSelected = res.rows
          .filter((r) => r.isValid && r.hasChanges)
          .map((r) => String(r.rowNumber));
        const fallbackSelected =
          defaultSelected.length > 0
            ? defaultSelected
            : res.rows.filter((r) => r.isValid).map((r) => String(r.rowNumber));
        setSelectedKeys(new Set(fallbackSelected));
        setActiveTab("ALL");
      } catch (cause) {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          setPreviewError(
            getErrorMessage(cause, "Không thể kiểm tra tệp import P2. Vui lòng thử lại."),
          );
        }
      } finally {
        if (!ctrl.signal.aborted) setIsPreviewLoading(false);
      }
    },
    [cleanupSession],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void runPreview(file, Number(importYear) || defaultYear);
  };

  const handleYearChange = (nextYear: string) => {
    setImportYear(nextYear);
    if (selectedFile) {
      void runPreview(selectedFile, Number(nextYear) || defaultYear);
    }
  };

  const handleDownloadTemplate = async () => {
    if (isDownloadingTemplate) return;
    setIsDownloadingTemplate(true);
    try {
      const targetYear = Number(importYear) || defaultYear;
      const filename = await b2SalaryApi.exportTableExcel(
        { ...filters, year: targetYear },
        1,
        100,
      );
      showToast("success", `Đã tải file mẫu ${filename}.`);
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Không thể tải file mẫu import P2."));
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const rows = useMemo(() => preview?.rows ?? [], [preview]);
  const year = preview?.year ?? Number(importYear);
  const columns = useMemo(() => buildImportColumns(year), [year]);
  const validRows = useMemo(() => rows.filter((row) => row.isValid), [rows]);
  const searchIndex = useMemo(
    () => rows.map((row) => normalizeVietnamese([
      row.systemCode, row.employeeName, row.companyCode, row.companyName, row.departmentName, row.jobTitle,
    ].join(" "))),
    [rows],
  );
  const matches = useMemo(() => {
    const query = normalizeVietnamese(keyword);
    return query ? rows.filter((_, index) => searchIndex[index].includes(query)) : rows;
  }, [keyword, rows, searchIndex]);
  const validMatches = useMemo(
    () => matches === rows ? validRows : matches.filter((row) => row.isValid),
    [matches, rows, validRows],
  );
  const changedRows = useMemo(() => validMatches.filter((row) => row.hasChanges), [validMatches]);
  const filteredRows = useMemo(() => {
    switch (activeTab) {
      case "VALID":
        return validMatches;
      case "CHANGED":
        return changedRows;
      case "ERROR":
        return matches.filter((row) => !row.isValid);
      default:
        return matches;
    }
  }, [activeTab, matches, validMatches, changedRows]);

  const pageRows = useMemo(
    () => filteredRows.slice((page - 1) * pageSize, page * pageSize),
    [filteredRows, page, pageSize],
  );

  const selectedRowNumbers = useMemo(
    () =>
      Array.from(selectedKeys)
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .sort((a, b) => a - b),
    [selectedKeys],
  );

  const handleExportPreview = async (rowNumbers: number[]) => {
    if (!preview || rowNumbers.length === 0 || isExportingPreview) return;
    setIsExportingPreview(true);
    try {
      const filename = await b2SalaryApi.exportImportPreview(
        preview.year,
        preview.sessionId,
        rowNumbers,
      );
      showToast("success", `Đã tải xuống tệp kiểm tra ${filename}.`);
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Không thể xuất file kiểm tra import."));
    } finally {
      setIsExportingPreview(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || selectedRowNumbers.length === 0 || isConfirming) return;
    setIsConfirming(true);
    try {
      await b2SalaryApi.confirmImport(preview.year, preview.sessionId, selectedRowNumbers);
      showToast(
        "success",
        `Đã xác nhận import ${selectedRowNumbers.length} dòng dữ liệu P2 năm ${preview.year}.`,
      );
      cleanupSession(preview.sessionId);
      setIsConfirmOpen(false);
      onImported();
      onBack();
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Không thể xác nhận import dữ liệu P2."));
    } finally {
      setIsConfirming(false);
    }
  };

  const busy = isConfirming || isExportingPreview;
  const yearPicker = (
    <div className="w-40 max-w-full">
      <AppSelect
        label="Năm import"
        value={importYear}
        onChange={handleYearChange}
        options={yearOptions}
        isDisabled={isPreviewLoading || busy}
        hasClear={false}
        hasSearch={false}
      />
    </div>
  );

  return (
    <PageFrame>
      <PageHeader
        title={preview ? "Xem trước dữ liệu P2" : "Import đánh giá lương P2"}
        artwork="evaluation"
        icon={<FileSpreadsheet className="h-6 w-6" />}
        description={preview
          ? `Năm ${preview.year} · ${rows.length.toLocaleString("vi-VN")} dòng · Ô tô màu có giá trị khác với hiện tại.`
          : "Chọn năm và tệp Excel để kiểm tra dữ liệu trước khi nhập."}
        actions={
          <>
            <AppButton
              label="Quay lại"
              icon={<ArrowLeft className="h-4 w-4" />}
              size="sm"
              variant="secondary"
              isDisabled={busy}
              onClick={onBack}
            />
            {preview ? (
              <>
                <AppButton
                  label={`Xuất Excel (${filteredRows.length.toLocaleString("vi-VN")})`}
                  icon={<Download className="h-4 w-4" />}
                  variant="secondary"
                  size="sm"
                  isLoading={isExportingPreview}
                  isDisabled={busy || !filteredRows.length}
                  onClick={() => void handleExportPreview(filteredRows.map((row) => row.rowNumber))}
                />
                <AppButton
                  label={`Xác nhận import (${selectedKeys.size})`}
                  icon={<Upload className="h-4 w-4" />}
                  variant="primary"
                  size="sm"
                  isDisabled={busy || !selectedKeys.size}
                  onClick={() => setIsConfirmOpen(true)}
                />
              </>
            ) : (
              <AppButton
                label="Tải file mẫu Excel"
                variant="secondary"
                size="sm"
                icon={<Download className="h-4 w-4" />}
                isLoading={isDownloadingTemplate}
                isDisabled={isDownloadingTemplate}
                onClick={() => void handleDownloadTemplate()}
              />
            )}
          </>
        }
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleFileChange}
      />
      {previewError && (
        <InlineErrorBanner
          message={previewError}
          onRetry={selectedFile ? () => void runPreview(selectedFile, Number(importYear)) : undefined}
        />
      )}
      {!selectedFile ? (
        <div
          className={`flex min-h-[55dvh] flex-col items-center justify-center gap-5 rounded-xl border border-dashed p-6 text-center ${dragging ? "border-accent bg-accent-muted" : "border-border bg-surface"}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) void runPreview(file, Number(importYear));
          }}
        >
          <span className="rounded-2xl bg-green-subtle p-4 text-green-vivid">
            <FileSpreadsheet className="h-10 w-10" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-primary">Kéo thả tệp Excel vào đây</h3>
            <p className="mt-1 text-sm text-secondary">Hỗ trợ .xlsx và .xls, tối đa 15 MB</p>
          </div>
          <div className="flex flex-wrap items-end justify-center gap-3 text-left">
            {yearPicker}
            <AppButton
              label="Chọn tệp Excel"
              variant="primary"
              size="sm"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3">
          {yearPicker}
          <div className="flex min-w-0 flex-1 basis-52 items-center gap-2 self-center">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-green-vivid" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-primary" title={selectedFile.name}>
                {selectedFile.name}
              </div>
              <AppButton
                label="Chọn tệp khác"
                variant="ghost"
                size="sm"
                isDisabled={isPreviewLoading || busy}
                onClick={() => fileInputRef.current?.click()}
              />
            </div>
          </div>
          {isPreviewLoading && <span role="status" className="self-center text-sm text-secondary">Đang kiểm tra dữ liệu…</span>}
          {preview && (
            <div className="w-full self-center sm:max-w-sm">
              <AppSearchInput
                label="Lọc nhân viên"
                value={keyword}
                onChange={(value) => {
                  setKeyword(value);
                  setPage(1);
                }}
                placeholder="Mã NV, họ tên, công ty, phòng ban…"
              />
            </div>
          )}
        </div>
      )}
      {(preview || isPreviewLoading) && (
        <div className="b2-import-preview min-w-0 pb-16">
          <DataTable
            data={pageRows}
            pagination={{
              page,
              pageSize,
              totalItems: filteredRows.length,
              pageSizeOptions: [10, 25, 50, 100],
              onPageChange: setPage,
              onPageSizeChange: (size) => {
                setPageSize(size);
                setPage(1);
              },
              itemLabel: "dòng",
            }}
            columns={columns}
            idKey={(row) => String(row.rowNumber)}
            density="compact"
            hasTopScrollbar
            isLoading={isPreviewLoading}
            emptyTitle="Không có dòng nào khớp bộ lọc"
            emptyDescription="Thử đổi từ khóa hoặc chọn Tất cả."
            toolbar={preview && (
              <>
                <div className="max-w-full overflow-x-auto">
                  <StatusFilterTabs
                    label="Lọc kết quả kiểm tra import P2"
                    value={activeTab}
                    onChange={(next) => {
                      setActiveTab(next);
                      setPage(1);
                    }}
                    items={[
                      { value: "ALL", label: "Tất cả", count: matches.length, tone: "blue" },
                      { value: "VALID", label: "Hợp lệ", count: validMatches.length, tone: "green" },
                      { value: "CHANGED", label: "Có thay đổi", count: changedRows.length, tone: "blue" },
                      { value: "ERROR", label: "Chỉ lỗi", count: matches.length - validMatches.length, tone: "orange" },
                    ]}
                  />
                </div>
                {validRows.length > 0 && (
                  <AppButton
                    size="sm"
                    variant="ghost"
                    label={selectedKeys.size === validRows.length ? "Bỏ chọn toàn bộ" : "Chọn tất cả dòng hợp lệ trong tệp"}
                    isDisabled={busy}
                    onClick={() => setSelectedKeys(
                      selectedKeys.size === validRows.length
                        ? new Set()
                        : new Set(validRows.map((row) => String(row.rowNumber))),
                    )}
                  />
                )}
              </>
            )}
            selection={preview ? {
              selectedKeys,
              onSelectedKeysChange: setSelectedKeys,
              getIsItemSelectable: (row) => row.isValid,
              getIsItemEnabled: (row) => row.isValid && !isConfirming,
              selectionLabel: () => "dòng đã chọn",
              actions: (
                <AppButton
                  label="Xuất dòng đã chọn"
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-4 w-4" />}
                  isDisabled={busy}
                  onClick={() => void handleExportPreview(selectedRowNumbers)}
                />
              ),
            } : undefined}
          />
        </div>
      )}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title="Xác nhận import dữ liệu lương P2"
        description={`Hệ thống sẽ ghi nhận ${selectedRowNumbers.length} dòng dữ liệu hợp lệ vào năm ${preview?.year ?? importYear}. Bạn có chắc chắn muốn tiếp tục?`}
        confirmLabel="Xác nhận import"
        cancelLabel="Hủy"
        isLoading={isConfirming}
        onConfirm={() => void handleConfirmImport()}
      />
    </PageFrame>
  );
}
