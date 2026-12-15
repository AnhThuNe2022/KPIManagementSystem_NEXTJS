"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCheck,
  CheckCircle2,
  CloudUpload,
  FileSpreadsheet,
  IdCard,
  Info,
  RefreshCw,
  RotateCcw,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  AppButton,
  AppSelect,
  AppTextInput,
  CompanyChip,
  ConfirmDialog,
  DataTable,
  DetailDialog,
  FilterBar,
  InlineErrorBanner,
  MetricStrip,
  PageFrame,
  PageHeader,
  StatusFilterTabs,
  TagBadge,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
  type ActiveFilterChip,
  type MetricCardItem,
  type SelectOption,
  type TableColumn,
} from "@/components/ds";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { employeeImportApi } from "../services/employeeImportApi";
import {
  EMPLOYEE_IMPORT_ACTION_META,
  EMPLOYEE_IMPORT_FILTER_OPTIONS,
  EMPLOYEE_IMPORT_MODE_META,
  filterImportItems,
  type EmployeeImportAction,
  type EmployeeImportConfirmResult,
  type EmployeeImportFilterMode,
  type EmployeeImportMode,
  type EmployeeImportPreviewItem,
  type EmployeeImportPreviewResult,
} from "../utils/employeeImportNormalizer";

const ACCEPTED_EXTENSIONS_RE = /\.(xlsx|xls)$/i;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MiB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EmployeeImportView({
  initialMode = "import",
}: {
  initialMode?: EmployeeImportMode;
}) {
  const showToast = useAppToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const validateCtrlRef = useRef<AbortController | null>(null);
  const confirmCtrlRef = useRef<AbortController | null>(null);

  const [mode, setMode] = useState<EmployeeImportMode>(initialMode);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isValidating, setIsValidating] = useState(false);
  const [validateError, setValidateError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [preview, setPreview] = useState<EmployeeImportPreviewResult | null>(null);

  const [filterMode, setFilterMode] = useState<EmployeeImportFilterMode>("ALL");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmResult, setConfirmResult] = useState<EmployeeImportConfirmResult | null>(null);

  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [detailRow, setDetailRow] = useState<EmployeeImportPreviewItem | null>(null);

  const modeMeta = EMPLOYEE_IMPORT_MODE_META[mode];

  // Abort any in-flight upload/confirm request on unmount
  useEffect(() => {
    return () => {
      validateCtrlRef.current?.abort();
      confirmCtrlRef.current?.abort();
    };
  }, []);

  const resetSession = useCallback(() => {
    validateCtrlRef.current?.abort();
    setSelectedFile(null);
    setPreview(null);
    setValidateError(null);
    setIsUnauthorized(false);
    setSelectedKeys(new Set());
    setFilterMode("ALL");
    setKeyword("");
    setPage(1);
    setConfirmResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleModeChange = (nextMode: string) => {
    const resolved = nextMode as EmployeeImportMode;
    if (resolved === mode) return;
    setMode(resolved);
    resetSession();
  };

  const runValidate = useCallback(
    async (file: File, targetMode: EmployeeImportMode) => {
      validateCtrlRef.current?.abort();
      const ctrl = new AbortController();
      validateCtrlRef.current = ctrl;

      setIsValidating(true);
      setValidateError(null);
      setIsUnauthorized(false);
      setConfirmResult(null);

      try {
        const result = await employeeImportApi.validate(targetMode, file, ctrl.signal);
        if (ctrl.signal.aborted) return;

        setPreview(result);
        setFilterMode("ALL");
        setKeyword("");
        setPage(1);

        // Pre-select all valid rows by default so HR can review and confirm quickly
        const initialValidKeys = new Set(
          result.items.filter((row) => row.isValid).map((row) => row.rowKey),
        );
        setSelectedKeys(initialValidKeys);

        if (result.items.length === 0) {
          showToast("warning", "Tệp Excel không có dòng dữ liệu nào để kiểm tra.");
        } else if (result.invalidCount > 0) {
          showToast(
            "warning",
            `Đã kiểm tra ${result.totalRows} dòng: ${result.validCount} hợp lệ, ${result.invalidCount} dòng lỗi.`,
          );
        } else {
          showToast(
            "success",
            `Tất cả ${result.validCount} dòng đều hợp lệ và sẵn sàng thực thi.`,
          );
        }
      } catch (cause) {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setPreview(null);
        setSelectedKeys(new Set());
        if (cause instanceof ApiRequestError && cause.status === 401) {
          setIsUnauthorized(true);
        }
        const message = getErrorMessage(
          cause,
          "Không thể kiểm tra tệp Excel. Vui lòng kiểm tra lại định dạng file mẫu.",
        );
        setValidateError(message);
        showToast("error", message);
      } finally {
        if (validateCtrlRef.current === ctrl) {
          validateCtrlRef.current = null;
        }
        if (!ctrl.signal.aborted) {
          setIsValidating(false);
        }
      }
    },
    [showToast],
  );

  const acceptFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!ACCEPTED_EXTENSIONS_RE.test(file.name)) {
        showToast("error", "Chỉ hỗ trợ tệp Excel định dạng .xlsx hoặc .xls.");
        return;
      }
      if (file.size === 0) {
        showToast("error", "Tệp Excel đang trống. Vui lòng chọn tệp khác.");
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        showToast("error", "Dung lượng tệp vượt quá giới hạn tối đa 15 MB.");
        return;
      }
      setSelectedFile(file);
      void runValidate(file, mode);
    },
    [mode, runValidate, showToast],
  );

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = "";
    acceptFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isValidating || isConfirming) return;
    acceptFile(event.dataTransfer.files?.[0]);
  };

  const handleDownloadTemplate = async () => {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    try {
      await employeeImportApi.downloadTemplate();
      showToast("success", "Đã tải file mẫu Excel nhân viên.");
    } catch (cause) {
      showToast("error", getErrorMessage(cause, "Chưa tải được file mẫu. Vui lòng thử lại."));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const allItems = useMemo(() => preview?.items ?? [], [preview]);

  const validItems = useMemo(() => allItems.filter((x) => x.isValid), [allItems]);

  const selectedItems = useMemo(
    () => allItems.filter((row) => row.isValid && selectedKeys.has(row.rowKey)),
    [allItems, selectedKeys],
  );

  const actionBreakdown = useMemo(() => {
    const counts: Record<EmployeeImportAction, number> = {
      Create: 0,
      Update: 0,
      CreateAssignment: 0,
      UpdateAssignment: 0,
      Unknown: 0,
    };
    for (const row of selectedItems) {
      counts[row.action] += 1;
    }
    return counts;
  }, [selectedItems]);

  const filterCounts = useMemo(() => {
    return {
      ALL: allItems.length,
      VALID: allItems.filter((x) => x.isValid).length,
      ERROR: allItems.filter((x) => !x.isValid).length,
      Create: allItems.filter((x) => x.action === "Create" && x.isValid).length,
      Update: allItems.filter((x) => x.action === "Update").length,
      CreateAssignment: allItems.filter((x) => x.action === "CreateAssignment").length,
      UpdateAssignment: allItems.filter((x) => x.action === "UpdateAssignment").length,
    };
  }, [allItems]);

  const filteredItems = useMemo(
    () => filterImportItems(allItems, filterMode, keyword),
    [allItems, filterMode, keyword],
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, pageSize, safePage]);

  const handleSelectAllValid = () => {
    if (validItems.length === 0) return;
    setSelectedKeys(new Set(validItems.map((r) => r.rowKey)));
  };

  const handleClearSelection = () => {
    setSelectedKeys(new Set());
  };

  const hasActiveSession = Boolean(preview?.sessionId && !confirmResult && !isValidating);
  const canConfirm = hasActiveSession && selectedItems.length > 0 && !isConfirming;

  const handleConfirmImport = async () => {
    if (!preview || !canConfirm || confirmCtrlRef.current) return;

    const ctrl = new AbortController();
    confirmCtrlRef.current = ctrl;
    setIsConfirming(true);

    try {
      const selectedRows = selectedItems.map((row) => row.rowNumber);
      const result = await employeeImportApi.confirm(
        mode,
        {
          sessionId: preview.sessionId,
          selectedRows,
        },
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;

      setConfirmResult(result);
      setConfirmOpen(false);
      showToast("success", result.message);
    } catch (cause) {
      if (isAbortError(cause) || ctrl.signal.aborted) return;
      const msg = getErrorMessage(cause, "Chưa thể hoàn tất thao tác import. Vui lòng thử lại.");
      showToast("error", msg);
    } finally {
      if (confirmCtrlRef.current === ctrl) {
        confirmCtrlRef.current = null;
      }
      if (!ctrl.signal.aborted) {
        setIsConfirming(false);
      }
    }
  };

  const modeTabItems = useMemo(
    () => [
      { value: "import", label: EMPLOYEE_IMPORT_MODE_META.import.tabLabel },
      {
        value: "update-systemcode",
        label: EMPLOYEE_IMPORT_MODE_META["update-systemcode"].tabLabel,
      },
    ],
    [],
  );

  const filterSelectOptions = useMemo<SelectOption[]>(
    () =>
      EMPLOYEE_IMPORT_FILTER_OPTIONS.map((opt) => ({
        value: opt.value,
        label: `${opt.label} (${filterCounts[opt.value]})`,
      })),
    [filterCounts],
  );

  const metricItems = useMemo<MetricCardItem[]>(() => {
    const totalRows = preview?.totalRows ?? 0;
    const validCount = preview?.validCount ?? 0;
    const invalidCount = preview?.invalidCount ?? 0;
    const validPct = totalRows > 0 ? `${Math.round((validCount / totalRows) * 100)}%` : undefined;
    return [
      {
        id: "total",
        label: "Tổng số dòng",
        value: totalRows,
        hint: selectedFile ? "trong file Excel" : "chưa tải tệp",
        icon: <FileSpreadsheet className="h-4 w-4" />,
        tone: "blue",
      },
      {
        id: "valid",
        label: "Dòng hợp lệ",
        value: validCount,
        hint: validPct,
        icon: <CheckCircle2 className="h-4 w-4" />,
        tone: "green",
      },
      {
        id: "invalid",
        label: "Dòng lỗi",
        value: invalidCount,
        hint: invalidCount > 0 ? "không thể chọn" : "không có lỗi",
        icon: <AlertCircle className="h-4 w-4" />,
        tone: invalidCount > 0 ? "red" : "neutral",
      },
      {
        id: "selected",
        label: "Đã chọn lưu",
        value: selectedItems.length,
        hint: validCount > 0 ? `/ ${validCount} hợp lệ` : undefined,
        icon: <BadgeCheck className="h-4 w-4" />,
        tone: "orange",
      },
    ];
  }, [preview, selectedFile, selectedItems.length]);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (filterMode !== "ALL") {
      const label =
        EMPLOYEE_IMPORT_FILTER_OPTIONS.find((o) => o.value === filterMode)?.label ?? filterMode;
      chips.push({
        key: "filterMode",
        label: `Hiển thị: ${label}`,
        onRemove: () => {
          setFilterMode("ALL");
          setPage(1);
        },
      });
    }
    if (keyword.trim()) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: ${keyword.trim()}`,
        onRemove: () => {
          setKeyword("");
          setPage(1);
        },
      });
    }
    return chips;
  }, [filterMode, keyword]);

  const columns = useMemo<TableColumn<EmployeeImportPreviewItem>[]>(
    () => [
      {
        key: "rowNumber",
        header: "Dòng",
        width: pixel(72),
        renderCell: (row) => (
          <span className="inline-flex min-w-[34px] items-center justify-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-bold tabular-nums text-primary">
            #{row.rowNumber}
          </span>
        ),
      },
      {
        key: "action",
        header: "Loại import",
        width: pixel(156),
        renderCell: (row) => {
          const meta = EMPLOYEE_IMPORT_ACTION_META[row.action];
          return (
            <TagBadge
              label={row.action === "Unknown" ? row.actionLabel : meta.label}
              tone={meta.tone}
            />
          );
        },
      },
      {
        key: "employee",
        header: "Nhân sự",
        width: proportional(1.6, { minWidth: 210 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-1">
            <UserIdentityCell
              name={row.fullName || "(Chưa có họ tên)"}
              subtitle={row.email || undefined}
            />
            <div className="flex flex-wrap items-center gap-1.5 pl-10">
              {row.oldSystemCode && row.oldSystemCode !== row.systemCode ? (
                <span className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                  <span className="text-secondary line-through">{row.oldSystemCode}</span>
                  <ArrowRight className="h-3 w-3 text-accent" aria-hidden="true" />
                  <span>{row.systemCode || "—"}</span>
                </span>
              ) : row.systemCode ? (
                <span
                  className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary"
                  title="Mã hệ thống (Mã HT)"
                >
                  <IdCard className="h-3 w-3 text-secondary" aria-hidden="true" />
                  HT: {row.systemCode}
                </span>
              ) : (
                <TagBadge label="Thiếu Mã HT" tone="orange" />
              )}
              {row.employeeCode ? (
                <span
                  className="inline-flex items-center rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium text-secondary"
                  title="Mã nhân viên (Mã NV)"
                >
                  NV: {row.employeeCode}
                </span>
              ) : null}
            </div>
          </div>
        ),
      },
      {
        key: "organization",
        header: "Đơn vị & Phòng ban",
        width: proportional(1.4, { minWidth: 175 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-1">
            <div>
              {row.companyCode ? (
                <CompanyChip companyCode={row.companyCode} size="sm" />
              ) : (
                <span className="text-xs text-secondary">—</span>
              )}
            </div>
            <span
              className="line-clamp-2 whitespace-normal break-words text-xs leading-snug text-primary"
              title={row.departmentName || undefined}
            >
              {row.departmentName || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "position",
        header: "Chức danh & Nhóm",
        width: proportional(1.0, { minWidth: 130 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-xs font-semibold text-primary" title={row.jobTitle}>
              {row.jobTitle || "—"}
            </span>
            <span className="truncate text-xs text-secondary" title={row.jobPosition}>
              {row.jobPosition || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "manager",
        header: "Quản lý trực tiếp",
        width: proportional(1.25, { minWidth: 165 }),
        renderCell: (row) => {
          if (!row.managerName && !row.managerSystemCode && !row.managerCompanyCode) {
            return <span className="text-xs text-secondary">—</span>;
          }
          return (
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-xs font-semibold text-primary" title={row.managerName}>
                {row.managerName || "—"}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {row.managerSystemCode ? (
                  <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-secondary">
                    {row.managerSystemCode}
                  </span>
                ) : null}
                {row.managerCompanyCode ? (
                  <CompanyChip companyCode={row.managerCompanyCode} size="sm" />
                ) : null}
              </div>
            </div>
          );
        },
      },
      {
        key: "result",
        header: "Kết quả",
        width: proportional(2.0, { minWidth: 270 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col items-start gap-1.5 whitespace-normal break-words text-left">
            <div className="flex flex-wrap items-center gap-1.5">
              {row.isValid ? (
                <TagBadge label="Hợp lệ" tone="green" />
              ) : (
                <TagBadge label="Không hợp lệ" tone="red" />
              )}
              {row.warnings.length > 0 ? (
                <TagBadge
                  label={
                    row.warnings.length === 1
                      ? "Cảnh báo"
                      : `${row.warnings.length} cảnh báo`
                  }
                  tone="orange"
                />
              ) : null}
            </div>

            {!row.isValid && row.errors.length > 0 ? (
              <button
                type="button"
                onClick={() => setDetailRow(row)}
                className="w-full cursor-pointer whitespace-normal break-words text-left text-xs leading-snug text-primary transition-colors hover:text-accent"
                title="Bấm để xem đầy đủ chi tiết lỗi"
              >
                {row.errors.length === 1 ? (
                  <span>{row.errors[0]}</span>
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {row.errors.slice(0, 3).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {row.errors.length > 3 ? (
                      <li className="font-semibold text-accent">
                        +{row.errors.length - 3} lỗi khác (bấm xem chi tiết)
                      </li>
                    ) : null}
                  </ul>
                )}
              </button>
            ) : null}

            {row.warnings.length > 0 ? (
              <button
                type="button"
                onClick={() => setDetailRow(row)}
                className="w-full cursor-pointer rounded-md border border-warning bg-warning-muted px-2 py-1.5 text-left text-xs leading-snug text-primary transition-opacity hover:opacity-90"
                title="Bấm để xem đầy đủ cảnh báo của dòng này"
              >
                {row.warnings.length === 1 ? (
                  <span className="flex items-start gap-1.5 whitespace-normal break-words">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{row.warnings[0]}</span>
                  </span>
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {row.warnings.slice(0, 3).map((warn, idx) => (
                      <li key={idx} className="whitespace-normal break-words">
                        {warn}
                      </li>
                    ))}
                    {row.warnings.length > 3 ? (
                      <li className="font-semibold text-accent">
                        +{row.warnings.length - 3} cảnh báo khác (bấm xem chi tiết)
                      </li>
                    ) : null}
                  </ul>
                )}
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <PageFrame maxWidth="full">
      <PageHeader
        artwork="organization"
        contextDomain="QUẢN LÝ NHÂN SỰ · IMPORT EXCEL"
        icon={<Users className="h-5 w-5" />}
        title={modeMeta.pageTitle}
        description={modeMeta.description}
        badge={
          preview ? (
            <TagBadge label={`${preview.validCount}/${preview.totalRows} hợp lệ`} tone={modeMeta.badgeTone} />
          ) : undefined
        }
        actions={
          <>
            <AppButton
              label="Quay lại"
              variant="secondary"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              href="/admin/UserInfor"
            />
            <AppButton
              label={downloadingTemplate ? "Đang tải..." : "Tải file mẫu"}
              variant="secondary"
              size="sm"
              icon={<FileSpreadsheet className="h-4 w-4" />}
              isLoading={downloadingTemplate}
              isDisabled={downloadingTemplate}
              onClick={() => void handleDownloadTemplate()}
            />
          </>
        }
      />

      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Mode Selector + Drag & Drop Upload Workspace */}
      <section
        aria-label="Chọn chế độ và tải tệp Excel"
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusFilterTabs
            label="Chế độ xử lý Excel"
            items={modeTabItems}
            value={mode}
            onChange={handleModeChange}
            size="sm"
          />

          <div className="flex flex-wrap items-center gap-2">
            {selectedFile ? (
              <>
                <AppButton
                  label="Chọn file khác"
                  variant="secondary"
                  size="sm"
                  icon={<Upload className="h-3.5 w-3.5" />}
                  isDisabled={isValidating || isConfirming}
                  onClick={() => fileInputRef.current?.click()}
                />
                <AppButton
                  label="Kiểm tra lại"
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw className={`h-3.5 w-3.5 ${isValidating ? "animate-spin" : ""}`} />}
                  isLoading={isValidating}
                  isDisabled={isValidating || isConfirming}
                  onClick={() => {
                    if (selectedFile) void runValidate(selectedFile, mode);
                  }}
                />
              </>
            ) : null}

            {!confirmResult ? (
              <AppButton
                label={
                  selectedItems.length > 0
                    ? `${modeMeta.actionLabel} (${selectedItems.length})`
                    : modeMeta.actionLabel
                }
                variant="primary"
                size="sm"
                icon={<CloudUpload className="h-4 w-4" />}
                isDisabled={!canConfirm}
                isLoading={isConfirming}
                onClick={() => setConfirmOpen(true)}
              />
            ) : null}
          </div>
        </div>

        {/* Upload Dropzone (expands before upload, compacts into sleek file strip once loaded) */}
        {!selectedFile ? (
          <div
            role="button"
            tabIndex={0}
            aria-label="Kéo thả hoặc chọn tệp Excel để kiểm tra"
            onClick={() => {
              if (!isValidating) fileInputRef.current?.click();
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !isValidating) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              isDragging
                ? "border-blue-ring bg-blue-subtle"
                : "border-border bg-muted/40 hover:border-blue-ring hover:bg-muted/70"
            }`}
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-blue-ring bg-blue-subtle text-blue-vivid">
              <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
            </span>

            <div className="flex max-w-xl flex-col gap-1">
              <p className="text-sm font-bold text-primary">
                Kéo thả tệp Excel (.xlsx, .xls) vào đây hoặc bấm để chọn tệp
              </p>
              <p className="text-xs leading-relaxed text-secondary">
                Hệ thống sẽ kiểm tra hợp lệ toàn bộ các cột (Mã HT, Mã NV, Mã Cty, Họ tên, Chức
                danh, Nhóm chức vụ, Phòng ban, Email, QLTT) và cho phép bạn chọn dòng trước khi lưu.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <AppButton
                label="Chọn file Excel"
                variant="primary"
                size="sm"
                icon={<Upload className="h-4 w-4" />}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              />
              <span className="text-xs text-secondary">Tối đa 15 MB · Sheet đầu tiên</span>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
              isDragging ? "border-blue-ring bg-blue-subtle" : "border-border bg-muted/40"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-green-ring bg-green-subtle text-primary">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-bold text-primary" title={selectedFile.name}>
                    {selectedFile.name}
                  </span>
                  <span className="text-xs tabular-nums text-secondary">
                    ({formatFileSize(selectedFile.size)})
                  </span>
                  {isValidating ? (
                    <TagBadge label="Đang kiểm tra dữ liệu..." tone="blue" />
                  ) : hasActiveSession && preview ? (
                    <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                      Phiên: {preview.sessionId.slice(0, 12)}
                      {preview.sessionId.length > 12 ? "…" : ""}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-secondary">
                  Kéo thả tệp Excel mới vào khung này bất cứ lúc nào để kiểm tra lại.
                </p>
              </div>
            </div>

            <AppButton
              label="Gỡ tệp"
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              isDisabled={isValidating || isConfirming}
              onClick={resetSession}
            />
          </div>
        )}
      </section>

      {/* Post-confirm completion summary */}
      {confirmResult ? (
        <section
          aria-label="Kết quả thực thi import"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-ring bg-green-subtle px-4 py-3.5"
        >
          <div className="flex min-w-0 items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-primary">Hoàn tất xử lý dữ liệu Excel</div>
              <p className="mt-0.5 text-xs text-primary">{confirmResult.message}</p>
              {confirmResult.errors.length > 0 ? (
                <ul className="mt-1.5 list-disc pl-4 text-xs text-secondary">
                  {confirmResult.errors.slice(0, 5).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              label="Import tệp khác"
              variant="secondary"
              size="sm"
              icon={<Upload className="h-3.5 w-3.5" />}
              onClick={resetSession}
            />
            <AppButton
              label="Về danh sách nhân viên"
              variant="primary"
              size="sm"
              icon={<Users className="h-3.5 w-3.5" />}
              href="/admin/UserInfor"
            />
          </div>
        </section>
      ) : null}

      {/* Validation error banner */}
      {validateError ? (
        <InlineErrorBanner
          title="Chưa thể kiểm tra tệp Excel"
          message={validateError}
          onRetry={selectedFile ? () => void runValidate(selectedFile, mode) : undefined}
        />
      ) : null}

      {/* 4-Card Summary Strip */}
      <MetricStrip items={metricItems} />

      {/* Preview Filter Bar */}
      <FilterBar
        primaryControls={
          <>
            <div className="min-w-[200px] flex-1">
              <AppTextInput
                label="Tìm trong kết quả"
                value={keyword}
                onChange={(val) => {
                  setKeyword(val);
                  setPage(1);
                }}
                placeholder="Tìm dòng, họ tên, mã HT, mã NV, email, phòng ban, lỗi..."
                startIcon="search"
                hasClear
                isDisabled={!preview || allItems.length === 0}
              />
            </div>
            <div className="w-full sm:w-[240px]">
              <AppSelect
                label="Hiển thị"
                value={filterMode}
                onChange={(val) => {
                  setFilterMode((val || "ALL") as EmployeeImportFilterMode);
                  setPage(1);
                }}
                options={filterSelectOptions}
                hasClear={false}
                hasSearch
                isDisabled={!preview || allItems.length === 0}
              />
            </div>
          </>
        }
        trailingActions={confirmResult ? null : (
          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              label={`Chọn tất cả hợp lệ (${validItems.length})`}
              variant="secondary"
              size="sm"
              icon={<CheckCheck className="h-3.5 w-3.5" />}
              isDisabled={!preview || validItems.length === 0 || isValidating || isConfirming}
              onClick={handleSelectAllValid}
            />
            <AppButton
              label="Bỏ chọn tất cả"
              variant="secondary"
              size="sm"
              icon={<XCircle className="h-3.5 w-3.5" />}
              isDisabled={selectedItems.length === 0 || isValidating || isConfirming}
              onClick={handleClearSelection}
            />
          </div>
        )}
        chips={activeChips}
        onReset={
          activeChips.length > 0
            ? () => {
                setFilterMode("ALL");
                setKeyword("");
                setPage(1);
              }
            : undefined
        }
      />

      {/* Preview Validation DataTable */}
      <DataTable
        data={pagedItems}
        columns={columns}
        idKey="rowKey"
        density="balanced"
        isLoading={isValidating}
        error={null}
        isUnauthorized={isUnauthorized}
        loginNextPath="/employees/import"
        emptyTitle={
          preview
            ? activeChips.length > 0
              ? "Không có dòng nào khớp bộ lọc hiện tại"
              : "Không tìm thấy dữ liệu nhân sự trong tệp Excel"
            : modeMeta.previewTitle
        }
        emptyDescription={
          preview
            ? activeChips.length > 0
              ? "Thử chuyển bộ lọc về Tất cả hoặc xóa từ khóa tìm kiếm."
              : "Kiểm tra lại sheet đầu tiên trong tệp Excel có chứa dòng dữ liệu theo đúng file mẫu hay không."
            : "Tải tệp Excel ở khu vực phía trên để xem trước danh sách kiểm tra hợp lệ trước khi lưu."
        }
        emptyActions={
          preview && activeChips.length > 0 ? (
            <AppButton
              label="Xem tất cả dòng"
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilterMode("ALL");
                setKeyword("");
                setPage(1);
              }}
            />
          ) : (
            <AppButton
              label="Chọn file Excel"
              variant="primary"
              size="sm"
              icon={<Upload className="h-4 w-4" />}
              onClick={() => fileInputRef.current?.click()}
            />
          )
        }
        headerSlot={
          preview ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
                <span className="font-bold text-primary">{modeMeta.previewTitle}</span>
                <span>·</span>
                <span className="tabular-nums">
                  Hiển thị <strong className="text-primary">{filteredItems.length}</strong> /{" "}
                  {allItems.length} dòng
                </span>
                {preview.invalidCount > 0 ? (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <Info className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Các dòng lỗi tự động khóa chọn.
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["ALL", "VALID", "ERROR"] as const).map((quick) => {
                  const active = filterMode === quick;
                  const label =
                    quick === "ALL"
                      ? `Tất cả (${filterCounts.ALL})`
                      : quick === "VALID"
                        ? `Hợp lệ (${filterCounts.VALID})`
                        : `Lỗi (${filterCounts.ERROR})`;
                  return (
                    <AppButton
                      key={quick}
                      label={label}
                      variant={active ? "primary" : "secondary"}
                      size="sm"
                      onClick={() => {
                        setFilterMode(quick);
                        setPage(1);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ) : undefined
        }
        selection={
          hasActiveSession && allItems.length > 0
            ? {
                selectedKeys,
                onSelectedKeysChange: setSelectedKeys,
                getIsItemSelectable: (row) => row.isValid,
                getIsItemEnabled: (row) => row.isValid,
                selectionLabel: (count) => (
                  <span>
                    Đã chọn <strong className="tabular-nums">{count}</strong> dòng hợp lệ
                  </span>
                ),
                actions: (
                  <AppButton
                    label={`${modeMeta.actionLabel} (${selectedItems.length})`}
                    variant="primary"
                    size="sm"
                    icon={<CloudUpload className="h-3.5 w-3.5" />}
                    isDisabled={!canConfirm}
                    isLoading={isConfirming}
                    onClick={() => setConfirmOpen(true)}
                  />
                ),
              }
            : undefined
        }
        pagination={
          preview && filteredItems.length > 0
            ? {
                page: safePage,
                pageSize,
                totalItems: filteredItems.length,
                pageSizeOptions: [20, 50, 100],
                onPageChange: setPage,
                onPageSizeChange: (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                },
                itemLabel: "dòng",
              }
            : undefined
        }
      />

      {/* Confirm Execute Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={(open) => {
          if (!isConfirming) setConfirmOpen(open);
        }}
        title={`Xác nhận ${modeMeta.actionLabel.toLowerCase()}`}
        confirmLabel={modeMeta.actionLabel}
        cancelLabel="Hủy"
        confirmVariant="primary"
        icon={<CloudUpload className="h-5 w-5" />}
        isLoading={isConfirming}
        onConfirm={() => void handleConfirmImport()}
        description={
          <div className="flex flex-col gap-3">
            <p className="text-sm text-secondary">{modeMeta.confirmDescription}</p>
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2 font-semibold text-primary">
                <span>Số dòng hợp lệ sẽ gửi lưu:</span>
                <span className="text-sm font-extrabold tabular-nums">
                  {selectedItems.length} dòng
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(
                  ["Create", "Update", "CreateAssignment", "UpdateAssignment"] as EmployeeImportAction[]
                )
                  .filter((k) => actionBreakdown[k] > 0)
                  .map((k) => (
                    <TagBadge
                      key={k}
                      label={`${EMPLOYEE_IMPORT_ACTION_META[k].shortLabel}: ${actionBreakdown[k]}`}
                      tone={EMPLOYEE_IMPORT_ACTION_META[k].tone}
                    />
                  ))}
              </div>
            </div>
            {preview && preview.invalidCount > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-warning bg-warning-muted px-3 py-2 text-xs text-primary">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {preview.invalidCount} dòng lỗi trong file đã được tự động loại bỏ khỏi danh sách
                  lưu.
                </span>
              </div>
            ) : null}
          </div>
        }
      />

      {/* Row Validation Error Detail Dialog */}
      <DetailDialog
        isOpen={Boolean(detailRow)}
        onOpenChange={(open) => {
          if (!open) setDetailRow(null);
        }}
        title={detailRow ? `Chi tiết kiểm tra dòng #${detailRow.rowNumber}` : ""}
        subtitle={
          detailRow
            ? [detailRow.fullName, detailRow.systemCode, detailRow.companyCode]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
      >
        {detailRow ? (
          <div className="flex flex-col gap-3 text-sm">
            {detailRow.errors.length > 0 ? (
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs font-bold text-primary">Danh sách lỗi phát hiện</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-primary">
                  {detailRow.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {detailRow.warnings.length > 0 ? (
              <div className="rounded-lg border border-warning bg-warning-muted p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Cảnh báo đối chiếu hồ sơ ({detailRow.warnings.length})</span>
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-primary">
                  {detailRow.warnings.map((warn, idx) => (
                    <li key={idx}>{warn}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-secondary">Mã HT:</span>{" "}
                <strong className="font-mono text-primary">{detailRow.systemCode || "—"}</strong>
              </div>
              <div>
                <span className="text-secondary">Mã NV:</span>{" "}
                <strong className="font-mono text-primary">{detailRow.employeeCode || "—"}</strong>
              </div>
              <div>
                <span className="text-secondary">Công ty:</span>{" "}
                <strong className="text-primary">{detailRow.companyCode || "—"}</strong>
              </div>
              <div>
                <span className="text-secondary">Phòng ban:</span>{" "}
                <strong className="text-primary">{detailRow.departmentName || "—"}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-secondary">Email:</span>{" "}
                <strong className="text-primary">{detailRow.email || "—"}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-secondary">QLTT:</span>{" "}
                <strong className="text-primary">
                  {[detailRow.managerName, detailRow.managerSystemCode, detailRow.managerCompanyCode]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </strong>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDialog>
    </PageFrame>
  );
}
