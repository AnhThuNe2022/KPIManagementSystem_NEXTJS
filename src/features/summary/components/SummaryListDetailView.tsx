"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import {
  ArrowLeft,
  Download,
  Eye,
  FileArchive,
  FileSpreadsheet,
  History,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  UserCheck,
} from "lucide-react";
import {
  AppButton,
  AppForm,
  AppSelect,
  AppTextArea,
  AppTextInput,
  BandBadge,
  CompanyChip,
  DataTable,
  EvaluationStatusBadge,
  ExportProgressBar,
  FilterBar,
  FormDialog,
  PageFrame,
  PageHeader,
  RowActionMenu,
  ScorePairCell,
  TagBadge,
  UserIdentityCell,
  pixel,
  proportional,
  useAppToast,
  type ActiveFilterChip,
  type SelectOption,
  type TableColumn,
} from "@/components/ds";
import {
  EVALUATION_STATUS_REGISTRY,
  EvaluationStatus,
  resolveBandSpec,
} from "@/design-system/registries";
import { UserRoleSystem } from "@/features/auth/types";
import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import {
  EvaluationApproversDialog,
  EvaluationHistoryDialog,
} from "@/features/evaluation/components/GeneralHrEvaluationDialogs";
import type { GeneralHrEvaluationDto, LookupOption } from "@/features/evaluation/types";
import { formatDate, formatScore } from "@/lib/format/formatters";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { summaryApi } from "../services/summaryApi";
import type {
  SummaryDetail,
  SummaryDetailFilters,
  SummaryEvaluationColumn,
  SummaryMode,
  SummaryNoteField,
  SummaryScreenType,
} from "../types";
import { SummaryReviewDialog, type SummaryReviewTarget } from "./SummaryReviewDialog";
import {
  SummaryScoreboard,
  type BandBucket,
  type ScoreboardMetrics,
} from "./SummaryScoreboard";

const ALL_STATUS_OPTIONS: SelectOption[] = Object.values(EvaluationStatus).map((status) => ({
  value: status,
  label: EVALUATION_STATUS_REGISTRY[status].label,
}));

const BAND_ORDER = ["A+", "A", "B+", "B", "C+", "C", "D", "—"] as const;
const BATCH_FETCH_PAGE_SIZE = 100;
const SINGLE_FETCH_MAX_ROWS = 500;

type BatchTaskKind =
  | "select-all"
  | "approve-all"
  | "export-selected"
  | "export-all"
  | "export-detail-selected"
  | "export-detail-all";

function asGeneralHrStub(row: SummaryDetail): GeneralHrEvaluationDto {
  return {
    id: row.evalId,
    userId: row.userId,
    name: row.userName,
    email: null,
    status: row.status,
    templateId: null,
    systemCode: row.userId,
    companyCode: row.companyCode,
    departmentName: row.departmentName,
    period: row.periodName,
    templateName: row.templateCode,
    submitDate: row.startDate,
    strDirectManager: row.userDoing,
  };
}

export function SummaryListDetailView({
  mode,
  periodId,
  companyId,
  typeScreen = "Summary",
}: {
  mode: SummaryMode;
  periodId: number;
  companyId: number;
  typeScreen?: SummaryScreenType;
}) {
  const showToast = useAppToast();
  const isHrSummary = mode === "HrSummary";
  const isVerticalManager = mode === "SummaryVerticalManager";
  const isHistory = typeScreen === "HistorySummary";
  const canEditBoardNote = !isHistory;
  const canEditVerticalNote = !isHistory && isVerticalManager;
  const backListPath = isHistory
    ? `/summary/summary-list-history/${mode}`
    : `/summary/summary-list/${mode}`;
  const approveActionLabel = isHrSummary ? "Gửi duyệt" : "Duyệt";
  const approveAllLabel = isHrSummary ? "Gửi duyệt tất cả" : "Duyệt tất cả";
  const reviewLevel = isHrSummary ? UserRoleSystem.HRSummary : UserRoleSystem.ManagerSenior;
  const routePath = isHistory
    ? `/summary/summary-list-detail-history/${mode}/${periodId}/${companyId}`
    : `/summary/summary-list-detail/${mode}/${periodId}/${companyId}`;

  const initialFilters = useMemo<SummaryDetailFilters>(
    () => ({
      status: "",
      keyword: "",
      companyId: companyId === 0 ? "-1" : String(companyId),
      departmentId: "-1",
    }),
    [companyId],
  );

  const [filters, setFilters] = useState<SummaryDetailFilters>(initialFilters);
  const [searchInput, setSearchInput] = useState("");
  const [activeBand, setActiveBand] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [reloadTick, setReloadTick] = useState(0);

  const [companies, setCompanies] = useState<LookupOption[]>([]);
  const [departments, setDepartments] = useState<LookupOption[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [items, setItems] = useState<SummaryDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [contextRow, setContextRow] = useState<SummaryDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  // Cross-page selection map keyed by String(evalId)
  const [selectedMap, setSelectedMap] = useState<Map<string, SummaryDetail>>(() => new Map());
  const selectedKeys = useMemo(() => new Set(selectedMap.keys()), [selectedMap]);
  const selectedRows = useMemo(() => Array.from(selectedMap.values()), [selectedMap]);

  // Dialogs
  const [reviewTarget, setReviewTarget] = useState<SummaryReviewTarget | null>(null);
  const [historyRow, setHistoryRow] = useState<SummaryDetail | null>(null);
  const [approversRow, setApproversRow] = useState<SummaryDetail | null>(null);
  const [noteTarget, setNoteTarget] = useState<{
    rows: SummaryDetail[];
    field: SummaryNoteField;
    initialValue: string;
  } | null>(null);
  const [noteValue, setNoteValue] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Batch task / export progress
  const [taskState, setTaskState] = useState<{
    kind: BatchTaskKind | null;
    progress: number;
    label: string;
  }>({ kind: null, progress: 0, label: "" });
  const taskCtrlRef = useRef<AbortController | null>(null);
  const taskResetTimerRef = useRef<number | null>(null);
  const fetchCtrlRef = useRef<AbortController | null>(null);
  const appliedKeywordRef = useRef(filters.keyword);
  appliedKeywordRef.current = filters.keyword;

  // Debounce search 300ms
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedKeywordRef.current) return;
    const timer = window.setTimeout(() => {
      setFilters((prev) => (prev.keyword === trimmed ? prev : { ...prev, keyword: trimmed }));
      setSelectedMap(new Map());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load companies
  useEffect(() => {
    const ctrl = new AbortController();
    setLookupError(null);
    const promise = isHrSummary
      ? companyApi.getForHrCompile(ctrl.signal)
      : companyApi.getAll(ctrl.signal);
    promise
      .then((list) => {
        if (!ctrl.signal.aborted) {
          setCompanies(list.map((c) => ({ id: String(c.id), name: c.companyName })));
        }
      })
      .catch((cause) => {
        if (!isAbortError(cause) && !ctrl.signal.aborted) {
          setLookupError(getErrorMessage(cause, "Chưa tải được danh sách công ty."));
        }
      });
    return () => ctrl.abort();
  }, [isHrSummary, reloadTick]);

  // Load departments (passes byUnitHrCompile = isHrSummary)
  useEffect(() => {
    const ctrl = new AbortController();
    const effectiveCompany = filters.companyId === "-1" ? "" : filters.companyId;
    departmentApi
      .list(effectiveCompany, "", {
        byUnitHrCompile: isHrSummary,
        signal: ctrl.signal,
      })
      .then((list) => {
        if (!ctrl.signal.aborted) {
          setDepartments(list.map((d) => ({ id: String(d.id), name: d.name })));
        }
      })
      .catch((cause) => {
        if (!ctrl.signal.aborted) {
          setDepartments([]);
          if (!isAbortError(cause)) {
            setLookupError((prev) => prev ?? getErrorMessage(cause, "Chưa tải được danh sách phòng ban."));
          }
        }
      });
    return () => ctrl.abort();
  }, [filters.companyId, isHrSummary, reloadTick]);

  // Load paged details
  const loadDetails = useCallback(async () => {
    fetchCtrlRef.current?.abort();
    const ctrl = new AbortController();
    fetchCtrlRef.current = ctrl;
    setIsLoading(true);
    setError(null);
    setIsUnauthorized(false);

    try {
      const res = await summaryApi.getDetails(
        mode,
        periodId,
        page,
        pageSize,
        filters,
        ctrl.signal,
        typeScreen,
      );
      if (ctrl.signal.aborted) return;
      const lastPage = Math.max(1, Math.ceil(res.total / pageSize));
      if (page > lastPage && res.total > 0) {
        setPage(lastPage);
        return;
      }
      setItems(res.items);
      setTotal(res.total);
      if (res.items[0]) setContextRow(res.items[0]);
      // Keep selected rows fresh with latest server fields
      setSelectedMap((prev) => {
        if (prev.size === 0) return prev;
        const next = new Map(prev);
        for (const row of res.items) {
          const key = String(row.evalId);
          if (next.has(key)) next.set(key, row);
        }
        return next;
      });
    } catch (err) {
      if (isAbortError(err) || ctrl.signal.aborted) return;
      setError(getErrorMessage(err, "Chưa tải được danh sách hồ sơ chi tiết."));
      setIsUnauthorized(err instanceof ApiRequestError && err.status === 401);
    } finally {
      if (!ctrl.signal.aborted) setIsLoading(false);
    }
  }, [filters, mode, page, pageSize, periodId, typeScreen]);

  useEffect(() => {
    void loadDetails();
    return () => fetchCtrlRef.current?.abort();
  }, [loadDetails, reloadTick]);

  useEffect(
    () => () => {
      taskCtrlRef.current?.abort();
      if (taskResetTimerRef.current !== null) {
        window.clearTimeout(taskResetTimerRef.current);
      }
    },
    [],
  );

  // Executive Scoreboard stats computed strictly from real loaded items
  const scoreboard = useMemo<ScoreboardMetrics>(() => {
    let mgrSum = 0;
    let mgrCount = 0;
    let selfSum = 0;
    let selfCount = 0;
    let rSum = 0;
    let rCount = 0;
    let canApproveCount = 0;
    const bandCounts = new Map<string, { tier: BandBucket["tier"]; count: number }>();

    for (const row of items) {
      if (row.managerSocre !== null && row.managerSocre !== undefined && !Number.isNaN(row.managerSocre)) {
        mgrSum += row.managerSocre;
        mgrCount += 1;
      }
      if (row.score !== null && row.score !== undefined && !Number.isNaN(row.score)) {
        selfSum += row.score;
        selfCount += 1;
      }
      if (row.rPercent !== null && row.rPercent !== undefined && !Number.isNaN(row.rPercent)) {
        rSum += row.rPercent;
        rCount += 1;
      }
      if (row.isCanApprove) canApproveCount += 1;

      const spec = resolveBandSpec(row.band);
      const prev = bandCounts.get(spec.label) ?? { tier: spec.tier, count: 0 };
      prev.count += 1;
      bandCounts.set(spec.label, prev);
    }

    const avgMgr = mgrCount > 0 ? mgrSum / mgrCount : null;
    const avgSelf = selfCount > 0 ? selfSum / selfCount : null;
    const delta =
      avgMgr !== null && avgSelf !== null ? Math.round((avgMgr - avgSelf) * 10) / 10 : null;
    const avgR = rCount > 0 ? rSum / rCount : null;

    const totalLoaded = items.length;
    const bands: BandBucket[] = Array.from(bandCounts.entries())
      .map(([label, meta]) => ({
        label,
        tier: meta.tier,
        count: meta.count,
        percent: totalLoaded > 0 ? (meta.count / totalLoaded) * 100 : 0,
      }))
      .sort((a, b) => {
        const ai = BAND_ORDER.indexOf(a.label as (typeof BAND_ORDER)[number]);
        const bi = BAND_ORDER.indexOf(b.label as (typeof BAND_ORDER)[number]);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a.label.localeCompare(b.label);
      });

    return { avgMgr, avgSelf, delta, avgR, canApproveCount, totalLoaded, bands };
  }, [items]);

  // Clear activeBand if no longer present in the loaded page
  useEffect(() => {
    if (activeBand && !scoreboard.bands.some((b) => b.label === activeBand)) {
      setActiveBand(null);
    }
  }, [activeBand, scoreboard.bands]);

  const displayedItems = useMemo(() => {
    if (!activeBand) return items;
    return items.filter((row) => resolveBandSpec(row.band).label === activeBand);
  }, [activeBand, items]);

  // Bridge DataTable's Set<string> selection updates into cross-page Map<string, SummaryDetail>
  const handleSelectedKeysChange: React.Dispatch<React.SetStateAction<Set<string>>> = useCallback(
    (updater) => {
      setSelectedMap((prevMap) => {
        const prevKeys = new Set(prevMap.keys());
        const nextKeys = typeof updater === "function" ? updater(prevKeys) : updater;
        const nextMap = new Map<string, SummaryDetail>();
        const pageRowByKey = new Map(items.map((r) => [String(r.evalId), r]));
        for (const key of nextKeys) {
          const existing = pageRowByKey.get(key) ?? prevMap.get(key);
          if (existing) nextMap.set(key, existing);
        }
        return nextMap;
      });
    },
    [items],
  );

  const openNoteDialog = useCallback(
    (target: SummaryDetail | SummaryDetail[], field: SummaryNoteField) => {
      const rows = Array.isArray(target) ? target : [target];
      if (rows.length === 0) return;
      const readField = (row: SummaryDetail) =>
        (field === "noteVerticalManager" ? row.noteVerticalManager : row.note) ?? "";
      const firstVal = readField(rows[0]);
      const allSame = rows.every((r) => readField(r) === firstVal);
      const initialValue = rows.length === 1 || allSame ? firstVal : "";
      setNoteTarget({ rows, field, initialValue });
      setNoteValue(initialValue);
    },
    [],
  );

  const handleSaveNote = async () => {
    if (!noteTarget || noteTarget.rows.length === 0 || isSavingNote) return;
    const { rows, field } = noteTarget;
    const isVerticalNote = field === "noteVerticalManager";
    const fieldLabel = isVerticalNote ? "nhận xét Quản lý ngành dọc" : "ý kiến Ban điều hành";
    setIsSavingNote(true);
    try {
      const updatedById = new Map<number, SummaryDetail>();
      const failedRows: SummaryDetail[] = [];
      let firstError: unknown = null;

      // Lưu theo từng đợt 5 request song song để tránh dồn tải khi chọn nhiều hồ sơ
      const CHUNK_SIZE = 5;
      for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
        const chunk = rows.slice(i, i + CHUNK_SIZE);
        const settled = await Promise.allSettled(
          chunk.map(async (row) => {
            await summaryApi.updateNote(row, noteValue, field);
            return row;
          }),
        );
        settled.forEach((res, idx) => {
          const row = chunk[idx];
          if (res.status === "fulfilled") {
            updatedById.set(
              row.evalId,
              isVerticalNote
                ? { ...row, noteVerticalManager: noteValue }
                : { ...row, note: noteValue },
            );
          } else {
            failedRows.push(row);
            if (firstError === null) firstError = res.reason;
          }
        });
      }

      if (updatedById.size > 0) {
        setItems((prev) => prev.map((r) => updatedById.get(r.evalId) ?? r));
        setSelectedMap((prev) => {
          if (prev.size === 0) return prev;
          const next = new Map(prev);
          for (const [id, updated] of updatedById) {
            const key = String(id);
            if (next.has(key)) next.set(key, updated);
          }
          return next;
        });
      }

      if (failedRows.length === 0) {
        setNoteTarget(null);
        showToast(
          "success",
          rows.length === 1
            ? `Đã lưu ${fieldLabel}.`
            : `Đã cập nhật ${fieldLabel} cho ${updatedById.size} hồ sơ.`,
        );
      } else if (updatedById.size > 0) {
        setNoteTarget({ rows: failedRows, field, initialValue: noteTarget.initialValue });
        showToast(
          "warning",
          `Đã lưu ${updatedById.size}/${rows.length} hồ sơ, còn ${failedRows.length} hồ sơ lỗi: ${getErrorMessage(firstError, "Vui lòng thử lại.")}`,
        );
      } else {
        showToast(
          "error",
          getErrorMessage(firstError, `Chưa lưu được ${fieldLabel}.`),
        );
      }
    } finally {
      setIsSavingNote(false);
    }
  };

  const runBatchTask = async (kind: BatchTaskKind) => {
    if (taskState.kind || isLoading || total === 0) return;
    const onlySelected = kind === "export-selected" || kind === "export-detail-selected";
    if (onlySelected && selectedRows.length === 0) return;

    if (taskResetTimerRef.current !== null) {
      window.clearTimeout(taskResetTimerRef.current);
      taskResetTimerRef.current = null;
    }

    const ctrl = new AbortController();
    taskCtrlRef.current = ctrl;
    setTaskState({
      kind,
      progress: 15,
      label: onlySelected
        ? `Đang chuẩn bị ${selectedRows.length} hồ sơ đã chọn...`
        : `Đang tải toàn bộ ${total} hồ sơ theo bộ lọc...`,
    });

    const collectFilteredDetails = async (): Promise<SummaryDetail[]> => {
      const collected = new Map<number, SummaryDetail>();
      let expectedTotal = total;
      const requestPageSize =
        total > 0 && total <= SINGLE_FETCH_MAX_ROWS ? total : BATCH_FETCH_PAGE_SIZE;

      for (let chunkPage = 1; chunkPage === 1 || collected.size < expectedTotal; chunkPage += 1) {
        const res = await summaryApi.getDetails(
          mode,
          periodId,
          chunkPage,
          requestPageSize,
          filters,
          ctrl.signal,
          typeScreen,
        );
        if (ctrl.signal.aborted) throw new DOMException("Aborted", "AbortError");
        if (chunkPage === 1) expectedTotal = res.total;
        const before = collected.size;
        for (const row of res.items) {
          collected.set(row.evalId, row);
        }
        const ratio = expectedTotal > 0 ? Math.min(1, collected.size / expectedTotal) : 1;
        setTaskState({
          kind,
          progress: Math.round(15 + ratio * 50),
          label: `Đang tải hồ sơ (${collected.size}/${expectedTotal})...`,
        });
        if (
          res.items.length === 0 ||
          collected.size >= expectedTotal ||
          collected.size === before
        ) {
          break;
        }
      }
      return Array.from(collected.values());
    };

    try {
      const targetRows = onlySelected ? selectedRows : await collectFilteredDetails();
      if (ctrl.signal.aborted) return;

      if (targetRows.length === 0) {
        showToast("info", "Không có hồ sơ nào theo bộ lọc hiện tại.");
        setTaskState({ kind: null, progress: 0, label: "" });
        return;
      }

      if (kind === "select-all") {
        setSelectedMap(new Map(targetRows.map((r) => [String(r.evalId), r])));
        showToast("info", `Đã chọn toàn bộ ${targetRows.length} hồ sơ.`);
        setTaskState({ kind: null, progress: 0, label: "" });
        return;
      }

      if (kind === "approve-all") {
        setTaskState({ kind: null, progress: 0, label: "" });
        setReviewTarget({ kind: "approve", rows: targetRows, all: true });
        return;
      }

      const isDetailedZip =
        kind === "export-detail-selected" || kind === "export-detail-all";
      setTaskState({
        kind,
        progress: 70,
        label: isDetailedZip
          ? `Đang nén Excel chi tiết (${targetRows.length} hồ sơ)...`
          : `Đang tạo Excel tổng hợp (${targetRows.length} hồ sơ)...`,
      });

      const filename = isDetailedZip
        ? await summaryApi.exportDetailedZip(
            targetRows.map((r) => r.evalId),
            ctrl.signal,
          )
        : await summaryApi.exportSummaryExcel(targetRows, ctrl.signal);

      if (ctrl.signal.aborted) return;
      setTaskState({ kind, progress: 100, label: `Đã tải xuống ${filename}` });
      showToast(
        "success",
        `Đã xuất ${isDetailedZip ? "Excel chi tiết" : "Excel tổng hợp"} cho ${targetRows.length} hồ sơ.`,
      );
      taskResetTimerRef.current = window.setTimeout(() => {
        taskResetTimerRef.current = null;
        setTaskState({ kind: null, progress: 0, label: "" });
      }, 1400);
    } catch (err) {
      if (isAbortError(err)) {
        showToast("info", "Đã hủy thao tác.");
      } else {
        showToast("error", getErrorMessage(err, "Chưa hoàn tất thao tác. Vui lòng thử lại."));
      }
      setTaskState({ kind: null, progress: 0, label: "" });
    } finally {
      taskCtrlRef.current = null;
    }
  };

  const handleReset = () => {
    setSearchInput("");
    setActiveBand(null);
    setFilters(initialFilters);
    setSelectedMap(new Map());
    setPage(1);
  };

  const companyDisplayName =
    filters.companyId === "-1"
      ? "Tất cả công ty"
      : companies.find((c) => c.id === filters.companyId)?.name ||
        contextRow?.companyName ||
        "Công ty theo kỳ đánh giá";

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (activeBand) {
      chips.push({
        key: "band",
        label: `Xếp loại: ${activeBand}`,
        onRemove: () => setActiveBand(null),
      });
    }
    if (filters.keyword) {
      chips.push({
        key: "keyword",
        label: `Từ khóa: ${filters.keyword}`,
        onRemove: () => {
          setSearchInput("");
          setFilters((p) => ({ ...p, keyword: "" }));
          setPage(1);
        },
      });
    }
    if (filters.status) {
      const label =
        EVALUATION_STATUS_REGISTRY[filters.status as EvaluationStatus]?.label ?? filters.status;
      chips.push({
        key: "status",
        label: `Trạng thái: ${label}`,
        onRemove: () => {
          setFilters((p) => ({ ...p, status: "" }));
          setPage(1);
        },
      });
    }
    if (filters.departmentId !== "-1") {
      const name =
        departments.find((d) => d.id === filters.departmentId)?.name ?? filters.departmentId;
      chips.push({
        key: "departmentId",
        label: `Phòng ban: ${name}`,
        onRemove: () => {
          setFilters((p) => ({ ...p, departmentId: "-1" }));
          setPage(1);
        },
      });
    }
    return chips;
  }, [activeBand, departments, filters]);

  const summaryColumns = useMemo<SummaryEvaluationColumn[]>(() => {
    const seen = new Map<string, SummaryEvaluationColumn>();
    for (const row of items) {
      const summary = row.evaluationSummary;
      if (!summary?.isDisplay || summary.columns.length === 0) continue;
      for (const col of summary.columns) {
        if (col.key && !seen.has(col.key)) {
          seen.set(col.key, { key: col.key, title: col.title || col.key });
        }
      }
    }
    return Array.from(seen.values());
  }, [items]);

  const showEvaluationSummaryColumns = summaryColumns.length > 0;

  // Khi EvaluationSummary.isDisplay = true, thay cụm điểm mặc định bằng cột động từ BE.
  const columns = useMemo<TableColumn<SummaryDetail>[]>(
    () => [
      {
        key: "employee",
        header: "Nhân viên",
        width: proportional(1.75, { minWidth: 162 }),
        renderCell: (row) => (
          <UserIdentityCell name={row.userName} code={row.userId} department={row.jobName} />
        ),
      },
      {
        key: "org",
        header: "Đơn vị",
        width: proportional(1.3, { minWidth: 136 }),
        renderCell: (row) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <CompanyChip companyCode={row.companyCode} companyName={row.companyName} />
            <span className="truncate text-xs text-secondary">{row.departmentName || "—"}</span>
          </div>
        ),
      },
      ...(showEvaluationSummaryColumns
        ? [
            {
              key: "selfScore",
              header: "Điểm tự ĐG",
              headerIcon: false,
              width: pixel(108),
              align: "center" as const,
              renderCell: (row: SummaryDetail) => (
                <span className="font-semibold tabular-nums text-primary">
                  {formatScore(row.score)}
                </span>
              ),
            },
            ...summaryColumns.map<TableColumn<SummaryDetail>>((col) => ({
              key: `eval-summary-${col.key}`,
              header: col.title,
              headerIcon: false,
              width: pixel(Math.min(188, Math.max(116, col.title.length * 7 + 36))),
              align: "center",
              renderCell: (row) => {
                const summary = row.evaluationSummary;
                if (!summary?.isDisplay) {
                  return <span className="text-secondary">—</span>;
                }
                const match = summary.columns.find((item) => item.key === col.key);
                const rawVal = match?.value;
                if (rawVal === null || rawVal === undefined || String(rawVal).trim() === "") {
                  return <span className="text-secondary">—</span>;
                }
                return (
                  <span className="font-semibold tabular-nums text-primary">
                    {typeof rawVal === "number" ? formatScore(rawVal) : String(rawVal)}
                  </span>
                );
              },
            })),
          ]
        : [
            {
              key: "scores",
              header: "Điểm ĐG",
              width: pixel(134),
              align: "center" as const,
              renderCell: (row: SummaryDetail) => (
                <ScorePairCell
                  primary={formatScore(row.score)}
                  primaryLabel="Tự ĐG"
                  secondary={formatScore(row.managerSocre)}
                  secondaryLabel="Quản lý"
                />
              ),
            },
            {
              key: "result",
              header: "Xếp loại & R",
              headerIcon: false,
              width: pixel(152),
              align: "center" as const,
              renderCell: (row: SummaryDetail) => (
                <div className="inline-flex flex-col items-center gap-0.5">
                  <BandBadge band={row.band} />
                  <span className="text-[11.5px] font-semibold tabular-nums text-secondary">
                    R = {formatScore(row.rPercent)}
                  </span>
                </div>
              ),
            },
          ]),
      {
        key: "status",
        header: "Trạng thái",
        width: pixel(164),
        renderCell: (row) => (
          <div className="flex min-w-0 max-w-full flex-col items-start gap-0.5 overflow-hidden">
            <EvaluationStatusBadge
              status={row.status}
              displayLabel={row.statusDisplay}
              isRejected={row.isReject}
              compact
            />
            {row.userDoing ? (
              <span
                className="block max-w-full truncate text-xs text-secondary"
                title={row.userDoing}
              >
                {row.userDoing}
              </span>
            ) : null}
            {!row.isCanApprove ? (
              <span className="max-w-full truncate text-[11.5px] font-medium text-status-warning">
                Chưa đủ quyền duyệt
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: "note",
        header: "Ý kiến BĐH",
        width: proportional(1.1, { minWidth: 118 }),
        renderCell: (row) =>
          canEditBoardNote ? (
            <button
              type="button"
              onClick={() => openNoteDialog(row, "note")}
              className="flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-left text-xs text-primary ds-interactive hover:border-border hover:bg-muted/60"
              title={row.note || "Nhấn để thêm ý kiến Ban điều hành"}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-secondary" />
              <span className="line-clamp-2 min-w-0">
                {row.note?.trim() || <span className="text-secondary">Thêm ý kiến...</span>}
              </span>
            </button>
          ) : (
            <span
              className="line-clamp-2 block min-w-0 text-xs text-primary"
              title={row.note?.trim() || undefined}
            >
              {row.note?.trim() || <span className="text-secondary">—</span>}
            </span>
          ),
      },
      {
        key: "noteVerticalManager",
        header: "QL ngành dọc nhận xét",
        width: proportional(1.15, { minWidth: 132 }),
        renderCell: (row) =>
          canEditVerticalNote ? (
            <button
              type="button"
              onClick={() => openNoteDialog(row, "noteVerticalManager")}
              className="flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-left text-xs text-primary ds-interactive hover:border-border hover:bg-muted/60"
              title={row.noteVerticalManager || "Nhấn để thêm nhận xét Quản lý ngành dọc"}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-secondary" />
              <span className="line-clamp-2 min-w-0">
                {row.noteVerticalManager?.trim() || (
                  <span className="text-secondary">Thêm nhận xét...</span>
                )}
              </span>
            </button>
          ) : (
            <span
              className="line-clamp-2 block min-w-0 text-xs text-primary"
              title={row.noteVerticalManager?.trim() || undefined}
            >
              {row.noteVerticalManager?.trim() || <span className="text-secondary">—</span>}
            </span>
          ),
      },
      {
        key: "actions",
        header: "Thao tác",
        headerIcon: false,
        width: pixel(264),
        align: "end",
        renderCell: (row) => {
          const menuItems = [
            ...(isHistory
              ? []
              : [
                  {
                    id: "approve",
                    label: approveActionLabel,
                    icon: <Send className="h-4 w-4" />,
                    onClick: () => setReviewTarget({ kind: "approve", rows: [row] }),
                  },
                  {
                    id: "reject",
                    label: "Trả về",
                    icon: <RotateCcw className="h-4 w-4" />,
                    variant: "destructive" as const,
                    onClick: () => setReviewTarget({ kind: "reject", rows: [row] }),
                  },
                ]),
            ...(canEditBoardNote
              ? [
                  {
                    id: "note",
                    label: "Ý kiến BĐH",
                    icon: <MessageSquare className="h-4 w-4" />,
                    onClick: () => openNoteDialog(row, "note"),
                  },
                ]
              : []),
            ...(canEditVerticalNote
              ? [
                  {
                    id: "note-vertical",
                    label: "QL ngành dọc nhận xét",
                    icon: <MessageSquare className="h-4 w-4" />,
                    onClick: () => openNoteDialog(row, "noteVerticalManager"),
                  },
                ]
              : []),
            {
              id: "approvers",
              label: "Người đang duyệt",
              icon: <UserCheck className="h-4 w-4" />,
              onClick: () => setApproversRow(row),
            },
          ];
          return (
            <div className="flex shrink-0 items-center justify-end gap-1">
              <AppButton
                label="Quá trình"
                variant="secondary"
                size="sm"
                icon={<History className="h-3.5 w-3.5" />}
                onClick={() => setHistoryRow(row)}
              />
              <AppButton
                label="Chi tiết"
                variant="secondary"
                size="sm"
                icon={<Eye className="h-3.5 w-3.5" />}
                href={`/evaluationDetail/${row.evalId}`}
              />
              {menuItems.length > 0 ? (
                <RowActionMenu
                  label={`Thao tác hồ sơ ${row.userName}`}
                  items={menuItems}
                />
              ) : null}
            </div>
          );
        },
      },
    ],
    [
      approveActionLabel,
      canEditBoardNote,
      canEditVerticalNote,
      isHistory,
      openNoteDialog,
      showEvaluationSummaryColumns,
      summaryColumns,
    ],
  );

  const isPartialScope = total > pageSize;

  return (
    <PageFrame maxWidth="full">
      {/* Compact PageHeader with inline Back action + Refresh + Approve All */}
      <PageHeader
        artwork="summary"
        icon={<FileSpreadsheet className="h-6 w-6" />}
        title={contextRow?.periodName || `Tổng hợp kỳ đánh giá #${periodId}`}
        contextMeta={
          contextRow
            ? `${companyDisplayName} · ${formatDate(contextRow.startDate)} — ${formatDate(contextRow.endDate)}`
            : companyDisplayName
        }
        badge={<TagBadge label={`${total} hồ sơ`} tone="blue" />}
        actions={
          <>
            <AppButton
              label="Quay lại"
              variant="secondary"
              size="md"
              icon={<ArrowLeft className="h-4 w-4" />}
              href={backListPath}
            />
            <AppButton
              label="Làm mới"
              variant="secondary"
              size="md"
              icon={<RefreshCw className="h-4 w-4" />}
              isLoading={isLoading}
              onClick={() => {
                setSelectedMap(new Map());
                setReloadTick((t) => t + 1);
              }}
            />
            {!isHistory ? (
              <AppButton
                label={approveAllLabel}
                variant="primary"
                size="md"
                icon={<Send className="h-4 w-4" />}
                isDisabled={isLoading || total === 0 || Boolean(taskState.kind)}
                onClick={() => void runBatchTask("approve-all")}
              />
            ) : null}
          </>
        }
      />

      {taskState.kind ? (
        <ExportProgressBar
          label={taskState.label}
          value={taskState.progress}
          onCancel={() => taskCtrlRef.current?.abort()}
        />
      ) : null}

      <SummaryScoreboard
        scoreboard={scoreboard}
        isLoading={isLoading && items.length === 0}
        isPartialScope={isPartialScope}
        total={total}
        selectedCount={selectedRows.length}
        activeBand={activeBand}
        isTaskBusy={isLoading || Boolean(taskState.kind)}
        onActiveBandChange={setActiveBand}
        onSelectAll={() => void runBatchTask("select-all")}
        onExportSummarySelected={() => void runBatchTask("export-selected")}
        onExportDetailSelected={() => void runBatchTask("export-detail-selected")}
        onExportSummaryAll={() => void runBatchTask("export-all")}
        onExportDetailAll={() => void runBatchTask("export-detail-all")}
      />

      {lookupError ? (
        <Banner status="warning" title="Cảnh báo bộ lọc" description={lookupError} />
      ) : null}

      <FilterBar
        primaryControls={
          <>
            <div className="min-w-[175px] flex-1">
              <AppTextInput
                label="Tìm kiếm"
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Tên nhân viên, mã nhân viên, chức danh..."
                startIcon="search"
                hasClear
              />
            </div>
            <div className="w-full sm:w-[170px]">
              <AppSelect
                label="Công ty"
                value={filters.companyId === "-1" ? "" : filters.companyId}
                onChange={(val) => {
                  setFilters((p) => ({
                    ...p,
                    companyId: val || "-1",
                    departmentId: "-1",
                  }));
                  setSelectedMap(new Map());
                  setActiveBand(null);
                  setPage(1);
                }}
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
                placeholder="Tất cả công ty"
              />
            </div>
            <div className="w-full sm:w-[170px]">
              <AppSelect
                label="Phòng ban"
                value={filters.departmentId === "-1" ? "" : filters.departmentId}
                onChange={(val) => {
                  setFilters((p) => ({ ...p, departmentId: val || "-1" }));
                  setSelectedMap(new Map());
                  setActiveBand(null);
                  setPage(1);
                }}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                placeholder="Tất cả phòng ban"
              />
            </div>
            <div className="w-full sm:w-[175px]">
              <AppSelect
                label="Trạng thái"
                value={filters.status}
                onChange={(status) => {
                  setFilters((p) => ({ ...p, status }));
                  setSelectedMap(new Map());
                  setActiveBand(null);
                  setPage(1);
                }}
                options={ALL_STATUS_OPTIONS}
                placeholder="Tất cả trạng thái"
              />
            </div>
          </>
        }
        chips={activeChips}
        onReset={activeChips.length > 0 ? handleReset : undefined}
      />

      <DataTable
        data={displayedItems}
        columns={columns}
        idKey={(row) => String(row.evalId)}
        isLoading={isLoading}
        error={error}
        isUnauthorized={isUnauthorized}
        loginNextPath={routePath}
        onRetry={() => setReloadTick((t) => t + 1)}
        toolbar={
          activeBand ? (
            <>
              <span className="text-xs text-secondary">
                Đang lọc theo xếp loại <strong className="font-semibold text-primary">{activeBand}</strong>:{" "}
                hiển thị <strong className="font-semibold tabular-nums text-primary">{displayedItems.length}</strong> /{" "}
                <strong className="font-semibold tabular-nums text-primary">{items.length}</strong> hồ sơ trên trang {page}
                {isPartialScope ? ` (tổng ${total} hồ sơ)` : ""}.
              </span>
              <AppButton
                label="Bỏ lọc xếp loại"
                variant="ghost"
                size="sm"
                onClick={() => setActiveBand(null)}
              />
            </>
          ) : undefined
        }
        emptyTitle={
          activeBand
            ? `Không có hồ sơ xếp loại ${activeBand} trên trang này`
            : "Chưa có hồ sơ chi tiết"
        }
        emptyDescription={
          activeBand
            ? "Nhấn bỏ lọc xếp loại để quay lại danh sách đầy đủ."
            : "Không tìm thấy hồ sơ đánh giá nào trong kỳ này với bộ lọc hiện tại."
        }
        emptyActions={
          activeBand ? (
            <AppButton
              label="Bỏ lọc xếp loại"
              variant="secondary"
              size="sm"
              onClick={() => setActiveBand(null)}
            />
          ) : undefined
        }
        selection={{
          selectedKeys,
          onSelectedKeysChange: handleSelectedKeysChange,
          actions: (
            <>
              {!isHistory ? (
                <>
                  <AppButton
                    label={`${approveActionLabel} (${selectedRows.length})`}
                    variant="primary"
                    size="sm"
                    icon={<Send className="h-3.5 w-3.5" />}
                    isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                    onClick={() => setReviewTarget({ kind: "approve", rows: selectedRows })}
                  />
                  <AppButton
                    label={`Trả về (${selectedRows.length})`}
                    variant="destructive"
                    size="sm"
                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                    isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                    onClick={() => setReviewTarget({ kind: "reject", rows: selectedRows })}
                  />
                </>
              ) : null}
              {canEditBoardNote ? (
                <AppButton
                  label="Ý kiến BĐH"
                  variant="secondary"
                  size="sm"
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                  isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                  onClick={() => openNoteDialog(selectedRows, "note")}
                />
              ) : null}
              {canEditVerticalNote ? (
                <AppButton
                  label="QL ngành dọc"
                  variant="secondary"
                  size="sm"
                  icon={<MessageSquare className="h-3.5 w-3.5" />}
                  isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                  onClick={() => openNoteDialog(selectedRows, "noteVerticalManager")}
                />
              ) : null}
              <AppButton
                label="Excel tổng hợp"
                variant="secondary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                onClick={() => void runBatchTask("export-selected")}
              />
              <AppButton
                label="Excel chi tiết"
                variant="secondary"
                size="sm"
                icon={<FileArchive className="h-3.5 w-3.5" />}
                isDisabled={selectedRows.length === 0 || Boolean(taskState.kind)}
                onClick={() => void runBatchTask("export-detail-selected")}
              />
            </>
          ),
        }}
        pagination={
          activeBand
            ? undefined
            : {
                page,
                pageSize,
                totalItems: total,
                pageSizeOptions: [10, 20, 50],
                onPageChange: setPage,
                onPageSizeChange: (nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                },
                itemLabel: "hồ sơ",
              }
        }
      />

      {!isHistory ? (
        <SummaryReviewDialog
          target={reviewTarget}
          mode={mode}
          level={reviewLevel}
          onClose={() => setReviewTarget(null)}
          onProcessed={(processedIds) => {
            const doneSet = new Set(processedIds.map(String));
            setSelectedMap((prev) => {
              const next = new Map(prev);
              for (const key of doneSet) next.delete(key);
              return next;
            });
            setReloadTick((t) => t + 1);
          }}
        />
      ) : null}

      <FormDialog
        isOpen={Boolean(noteTarget)}
        onOpenChange={(open) => {
          if (!open) setNoteTarget(null);
        }}
        title={
          noteTarget?.field === "noteVerticalManager"
            ? "Nhận xét Quản lý ngành dọc"
            : "Ý kiến Ban điều hành"
        }
        subtitle={
          noteTarget
            ? noteTarget.rows.length === 1
              ? `${noteTarget.rows[0].userName} (${noteTarget.rows[0].userId}) · ${noteTarget.rows[0].companyCode}`
              : `Áp dụng chung cho ${noteTarget.rows.length} hồ sơ đã chọn (ghi đè nội dung hiện tại của các hồ sơ này).`
            : undefined
        }
        isDirty={Boolean(noteTarget && noteValue !== noteTarget.initialValue)}
        isSubmitting={isSavingNote}
        submitLabel={
          noteTarget && noteTarget.rows.length > 1
            ? `Áp dụng (${noteTarget.rows.length})`
            : noteTarget?.field === "noteVerticalManager"
              ? "Lưu nhận xét"
              : "Lưu ý kiến"
        }
        onSubmit={handleSaveNote}
      >
        <AppForm>
          <AppTextArea
            label={
              noteTarget?.field === "noteVerticalManager"
                ? "Nội dung nhận xét"
                : "Nội dung ý kiến"
            }
            value={noteValue}
            onChange={setNoteValue}
            placeholder={
              noteTarget?.field === "noteVerticalManager"
                ? "Nhập nhận xét của Quản lý ngành dọc..."
                : "Nhập ghi chú, ý kiến nhận xét của Ban điều hành..."
            }
            rows={5}
            isDisabled={isSavingNote}
          />
        </AppForm>
      </FormDialog>

      <EvaluationHistoryDialog
        evaluation={historyRow ? asGeneralHrStub(historyRow) : null}
        onClose={() => setHistoryRow(null)}
      />
      <EvaluationApproversDialog
        evaluation={approversRow ? asGeneralHrStub(approversRow) : null}
        onClose={() => setApproversRow(null)}
      />
    </PageFrame>
  );
}
