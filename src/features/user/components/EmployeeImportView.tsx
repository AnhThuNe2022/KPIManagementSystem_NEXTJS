"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  CloudUpload,
  Download,
  FileSpreadsheet,
  IdCard,
  RefreshCw,
  RotateCcw,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  AppButton,
  AppSelect,
  AppIconButton,
  AppSearchInput,
  CompanyChip,
  ConfirmDialog,
  DataTable,
  DetailDialog,
  InlineErrorBanner,
  PageFrame,
  StatusFilterTabs,
  TagBadge,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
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

function SpreadsheetArtwork() {
  return (
    <svg viewBox="0 0 180 120" className="h-24 w-36 sm:h-28 sm:w-44" aria-hidden="true">
      <ellipse cx="90" cy="108" rx="63" ry="6" className="fill-blue-subtle" />
      <g transform="rotate(-12 84 70)" className="fill-blue-subtle stroke-blue-ring">
        <rect x="40" y="22" width="74" height="82" rx="9" />
        <path d="M50 37h51M50 45h33" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="60" y="13" width="79" height="94" rx="10" className="fill-card stroke-blue-ring" strokeWidth="1.5" />
      <path d="M60 23a10 10 0 0 1 10-10h59a10 10 0 0 1 10 10v11H60Z" className="fill-green-vivid" />
      <path d="M71 24h27" strokeWidth="3" strokeLinecap="round" className="stroke-card" />
      <g className="fill-green-subtle stroke-green-ring">
        <rect x="71" y="44" width="57" height="51" rx="3" />
        <path d="M71 57h57M71 70h57M71 82h57M88 44v51M110 44v51" fill="none" />
      </g>
      <rect x="34" y="51" width="45" height="44" rx="9" className="fill-green-vivid stroke-card" strokeWidth="3" />
      <path d="m50 64 13 18m0-18L50 82" strokeWidth="4.5" strokeLinecap="round" className="stroke-card" />
      <circle cx="134" cy="89" r="20" className="fill-accent stroke-card" strokeWidth="3" />
      <path d="M134 97V81m-7 7 7-7 7 7" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="stroke-card" />
    </svg>
  );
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

  const [statusFilter, setStatusFilter] = useState<EmployeeImportFilterMode>("ALL");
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

  const clearFilters = useCallback(() => {
    setStatusFilter("ALL");
    setFilterMode("ALL");
    setKeyword("");
    setPage(1);
  }, []);

  const resetSession = useCallback(() => {
    validateCtrlRef.current?.abort();
    setIsValidating(false);
    setIsDragging(false);
    setSelectedFile(null);
    setPreview(null);
    setValidateError(null);
    setIsUnauthorized(false);
    setSelectedKeys(new Set());
    clearFilters();
    setConfirmResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [clearFilters]);

  const handleModeChange = (nextMode: string) => {
    const resolved = nextMode as EmployeeImportMode;
    if (resolved === mode || isConfirming) return;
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
        clearFilters();

        // Pre-select all valid rows by default so HR can review and confirm quickly
        const initialValidKeys = new Set(
          result.items.filter((row) => row.isValid).map((row) => row.rowKey),
        );
        setSelectedKeys(initialValidKeys);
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
      } finally {
        if (validateCtrlRef.current === ctrl) {
          validateCtrlRef.current = null;
        }
        if (!ctrl.signal.aborted) {
          setIsValidating(false);
        }
      }
    },
    [clearFilters],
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

  const statusItems = useMemo(
    () => filterImportItems(allItems, statusFilter, ""),
    [allItems, statusFilter],
  );

  const filteredItems = useMemo(
    () => filterImportItems(statusItems, filterMode, keyword),
    [statusItems, filterMode, keyword],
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
      {
        value: "import",
        label: EMPLOYEE_IMPORT_MODE_META.import.tabLabel,
        icon: <Users className="hidden h-4 w-4 sm:block" />,
      },
      {
        value: "update-systemcode",
        label: EMPLOYEE_IMPORT_MODE_META["update-systemcode"].tabLabel,
        icon: <IdCard className="hidden h-4 w-4 sm:block" />,
      },
    ],
    [],
  );

  const filterSelectOptions = useMemo<SelectOption[]>(
    () =>
      EMPLOYEE_IMPORT_FILTER_OPTIONS.map(({ value, label }) => ({
        value,
        label: value === "ALL" ? label : `${label} (${filterImportItems(statusItems, value, "").length})`,
      })),
    [statusItems],
  );

  const changeFilter = (value: string) => {
    setFilterMode((value || "ALL") as EmployeeImportFilterMode);
    setPage(1);
  };

  const columns = useMemo<TableColumn<EmployeeImportPreviewItem>[]>(
    () => [
      {
        key: "rowNumber",
        header: "Dòng",
        width: pixel(86),
        renderCell: (row) => (
          <span className="inline-flex min-w-[34px] items-center justify-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-bold tabular-nums text-primary">
            #{row.rowNumber}
          </span>
        ),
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
        key: "organization",
        header: "Đơn vị",
        width: proportional(1.4, { minWidth: 156 }),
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
        header: "Chức danh",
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
        width: proportional(1.25, { minWidth: 154 }),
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
        width: proportional(2.0, { minWidth: 224 }),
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

  const busy = isValidating || isConfirming;
  const fileStatus = () => {
    if (isValidating) return "Đang kiểm tra dữ liệu…";
    if (isDragging) return "Thả tệp mới để thay thế";
    if (confirmResult) return "Đã xử lý";
    if (!preview) return "Chưa thể kiểm tra tệp";
    if (!allItems.length) return "Không có dữ liệu";
    if (validItems.length === allItems.length) return `${allItems.length} dòng hợp lệ`;
    return `${validItems.length} dòng hợp lệ, ${allItems.length - validItems.length} dòng lỗi`;
  };
  const allSelected = validItems.length > 0 && selectedItems.length === validItems.length;
  const hasFilters = statusFilter !== "ALL" || filterMode !== "ALL" || Boolean(keyword.trim());

  return (
    <PageFrame>
      <section
        aria-label="Xử lý dữ liệu nhân viên từ Excel"
        className={`flex w-full min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-3 sm:gap-5 sm:p-5 ${
          selectedFile
            ? ""
            : "min-h-[calc(100dvh-60px-1.5rem)] min-[701px]:min-h-[calc(100dvh-var(--shell-header-height)-8px-1.5rem)] md:min-h-[calc(100dvh-var(--shell-header-height)-8px-2rem)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-between">
          <StatusFilterTabs
            label="Chế độ xử lý Excel"
            items={modeTabItems}
            value={mode}
            onChange={handleModeChange}
          />
          <div className="order-first flex w-full items-center justify-between gap-2 sm:order-none sm:w-auto">
            <AppButton
              label="Quay lại"
              variant="ghost"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
              href="/admin/UserInfor"
            />
            <AppButton
              label={downloadingTemplate ? "Đang tải…" : "Tải file mẫu"}
              variant="secondary"
              size="sm"
              icon={<Download className="h-4 w-4" />}
              isLoading={downloadingTemplate}
              isDisabled={downloadingTemplate}
              onClick={() => void handleDownloadTemplate()}
            />
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleFileInputChange}
        />

        <div
          onClick={(event) => {
            if (!selectedFile && !(event.target as Element).closest("button")) fileInputRef.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!busy) setIsDragging(true);
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
              setIsDragging(false);
            }
          }}
          onDrop={handleDrop}
          className={`relative rounded-xl border transition-colors ${selectedFile ? "" : "grid flex-1 place-items-center"} ${
            isDragging
              ? "border-dashed border-accent bg-blue-subtle"
              : selectedFile
                ? "border-border bg-muted/40"
                : "cursor-pointer border-dashed border-blue-ring bg-blue-subtle/30 hover:border-accent hover:bg-blue-subtle/50"
          }`}
        >
          {!selectedFile ? (
            <div className="flex min-w-0 flex-col items-center px-4 py-8 text-center sm:px-8">
              <SpreadsheetArtwork />
              <h1 className="mt-5 text-balance text-xl font-extrabold leading-snug tracking-tight text-primary sm:text-2xl">
                {isDragging ? "Thả tệp để kiểm tra" : modeMeta.pageTitle}
              </h1>
              <p className="mt-2 max-w-lg text-balance text-sm leading-relaxed text-secondary">
                {modeMeta.description}
              </p>
              <div className="mt-6">
                <AppButton
                  label="Chọn tệp Excel"
                  variant="primary"
                  icon={<Upload className="h-4 w-4" />}
                  onClick={() => fileInputRef.current?.click()}
                />
              </div>
              <p className="mt-4 text-balance text-xs leading-relaxed text-secondary">
                <span className="hidden sm:inline">Kéo thả tệp </span>.xlsx hoặc .xls &nbsp;·&nbsp; Tối đa 15 MB
                <span className="hidden sm:inline"> &nbsp;·&nbsp; </span>
                <span className="block sm:inline">Chỉ đọc trang tính đầu tiên</span>
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-3 sm:px-4">
              <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-subtle text-green-vivid">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-bold text-primary" title={selectedFile.name}>
                    {selectedFile.name}
                  </h1>
                  <p className="mt-1 text-xs text-secondary" role="status">
                    {formatFileSize(selectedFile.size)} · {fileStatus()}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!confirmResult ? (
                  <AppButton
                    label="Đổi tệp"
                    variant="secondary"
                    size="sm"
                    icon={<Upload className="h-4 w-4" />}
                    isDisabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                  />
                ) : null}
                {!validateError ? (
                  <AppButton
                    label="Kiểm tra lại"
                    variant="secondary"
                    size="sm"
                    icon={<RefreshCw className="h-4 w-4" />}
                    isLoading={isValidating}
                    isDisabled={busy}
                    onClick={() => void runValidate(selectedFile, mode)}
                  />
                ) : null}
                {!confirmResult ? (
                  <AppIconButton
                    label="Gỡ tệp"
                    tooltip="Gỡ tệp"
                    icon={<XCircle className="h-4 w-4" />}
                    isDisabled={busy}
                    onClick={resetSession}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>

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

        {validateError ? (
          <InlineErrorBanner
            title="Chưa thể kiểm tra tệp Excel"
            message={validateError}
            isUnauthorized={isUnauthorized}
            loginNextPath="/employees/import"
            onRetry={selectedFile ? () => void runValidate(selectedFile, mode) : undefined}
          />
        ) : null}

        {preview && !isValidating ? (
          <div
            className="flex min-w-0 flex-col gap-3"
            role="region"
            aria-label={modeMeta.previewTitle}
          >
            {allItems.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <StatusFilterTabs
                    label="Kết quả kiểm tra"
                    items={[
                      { value: "ALL", label: "Tất cả", count: allItems.length },
                      { value: "VALID", label: "Hợp lệ", count: validItems.length, tone: "green" },
                      { value: "ERROR", label: "Lỗi", count: allItems.length - validItems.length, tone: "orange" },
                    ]}
                    value={statusFilter}
                    onChange={(value) => {
                      setStatusFilter(value as EmployeeImportFilterMode);
                      setPage(1);
                    }}
                  />
                  {hasActiveSession ? (
                    <AppButton
                      label={allSelected ? "Bỏ chọn tất cả" : `Chọn tất cả hợp lệ (${validItems.length})`}
                      variant="ghost"
                      size="sm"
                      icon={allSelected ? <XCircle className="h-4 w-4" /> : <CheckCheck className="h-4 w-4" />}
                      isDisabled={!validItems.length || busy}
                      onClick={allSelected ? handleClearSelection : handleSelectAllValid}
                    />
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-[1_1_18rem]">
                    <AppSearchInput
                      label="Tìm trong kết quả"
                      value={keyword}
                      onChange={(value) => {
                        setKeyword(value);
                        setPage(1);
                      }}
                      placeholder="Tìm tên, mã, email hoặc lỗi…"
                    />
                  </div>
                  <div className="w-full min-w-0 sm:w-64">
                    <AppSelect
                      label="Lọc theo loại import"
                      isLabelHidden
                      size="sm"
                      value={filterMode}
                      onChange={changeFilter}
                      options={filterSelectOptions}
                      hasClear={false}
                    />
                  </div>
                  {hasFilters ? (
                    <AppButton
                      label="Xóa lọc"
                      icon={<RotateCcw className="h-4 w-4" />}
                      variant="ghost"
                      size="sm"
                      onClick={clearFilters}
                    />
                  ) : null}
                </div>
              </>
            ) : null}
            <DataTable
              data={pagedItems}
              columns={columns}
              idKey="rowKey"
              density="balanced"
              emptyTitle={hasFilters ? "Không có dòng nào khớp bộ lọc" : "Tệp chưa có dữ liệu nhân viên"}
              emptyDescription={
                hasFilters
                  ? "Thử đổi bộ lọc hoặc từ khóa tìm kiếm."
                  : "Kiểm tra lại trang tính đầu tiên trong tệp Excel rồi chọn lại tệp."
              }
              emptyActions={
                hasFilters ? (
                  <AppButton label="Xóa bộ lọc" variant="secondary" size="sm" onClick={clearFilters} />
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
                          label={modeMeta.actionLabel}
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
                filteredItems.length > 0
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
          </div>
        ) : null}
      </section>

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
