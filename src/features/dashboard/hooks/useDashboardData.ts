"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SelectOption } from "@/components/ds/FormControls";
import {
  isEditableEvaluationStatus,
  resolveEvaluationStatusGroup,
} from "@/design-system/registries";
import { useAuth } from "@/features/auth/AuthProvider";
import { UserRoleSystem } from "@/features/auth/types";
import { evaluationApi } from "@/features/evaluation/services/evaluationApi";
import { evaluationFormApi } from "@/features/evaluation/services/evaluationFormApi";
import { generalHrEvaluationApi } from "@/features/evaluation/services/generalHrEvaluationApi";
import { pendingEvaluationApi } from "@/features/evaluation/services/pendingEvaluationApi";
import type { EvaluationApprover, EvaluationDto } from "@/features/evaluation/types";
import { flattenTemplatePeriods } from "@/features/evaluation/utils/templatePeriodFlatten";
import { useMyMenus } from "@/features/menus/components/MenuAccessGuard";
import type { MenuDto } from "@/features/menus/types";
import { notificationApi } from "@/features/notifications/services/notificationApi";
import type { NotificationItem } from "@/features/notifications/types";
import { kpiReportApi } from "@/features/reports/services/kpiReportApi";
import type { KpiReportDetail, PeriodSupportDto } from "@/features/reports/types";
import { CORE_SCORE_TIERS, FIXED_SCORE_ORDER } from "@/features/statistics/constants";
import { statisticsApi } from "@/features/statistics/services/statisticsApi";
import type {
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatisticalEvaluationTypeDto,
  StatisticalPeriodDto,
  StatusStatRow,
  TopEmployeeStatRow,
} from "@/features/statistics/types";
import {
  classifyStatusTone,
  computeKpiSummary,
  computeLeaderboardAnalytics,
  groupCompanyStatusStats,
  rankTopEmployees,
} from "@/features/statistics/utils/analytics";
import {
  buildCompanyMap,
  deriveCompaniesFromStatsRows,
  pickDefaultPeriodId,
  pickDefaultTypeId,
} from "@/features/statistics/utils/companyMeta";
import { NOTIFICATIONS_CHANGED_EVENT, subscribeAppEvent } from "@/lib/events/appEvents";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import type {
  DashboardActionItem,
  DashboardApprovalNode,
  DashboardCompanyStanding,
  DashboardLatestFlowSummary,
  DashboardLeaderboardEntry,
  DashboardPeriodCountdown,
  DashboardPersonalScoreHistory,
  DashboardPersonalSummary,
  DashboardScoreTierItem,
} from "../types";

const SCORE_TIER_TONE_MAP: Record<string, DashboardScoreTierItem["tone"]> = {
  "1.0": "green",
  "0.9": "blue",
  "0.8": "orange",
  "0.3": "red",
  unranked: "neutral",
};

function resolveScoreTierTone(key: string): DashboardScoreTierItem["tone"] {
  if (key in SCORE_TIER_TONE_MAP) return SCORE_TIER_TONE_MAP[key];
  const lower = key.toLowerCase();
  if (/chưa\s*(xếp\s*loại|chấm|đánh\s*giá)/.test(lower)) return "neutral";
  if (/không\s*đạt|chưa\s*đạt|yếu|kém|^d\b/.test(lower)) return "red";
  if (/xuất\s*sắc|tốt|^a[\s+-]?$/.test(lower)) return "green";
  if (/khá|^b[\s+-]?$/.test(lower)) return "blue";
  if (/trung\s*bình|đạt|^c[\s+-]?$/.test(lower)) return "orange";
  const num = Number.parseFloat(key.replace(",", "."));
  if (Number.isFinite(num)) {
    if (num >= 0.95) return "green";
    if (num >= 0.85) return "blue";
    if (num >= 0.6) return "orange";
    if (num > 0) return "red";
    return "neutral";
  }
  return "blue";
}

function resolveScoreTierLabel(
  key: string,
  tierMap: Map<string, (typeof CORE_SCORE_TIERS)[number]>,
): string {
  if (key === "unranked") return "Chưa xếp loại";
  const def = tierMap.get(key);
  if (def) return `${def.description} (${def.label})`;
  return /^\d+(?:[.,]\d+)?$/.test(key) ? `Mức ${key}` : key;
}

const EMPTY_PENDING_FILTERS = {
  keyword: "",
  companyId: "",
  departmentId: "",
  typeId: "",
  periodId: "",
};

interface SavedDashboardFilters {
  typeId?: string;
  periodId?: string;
  companyId?: string;
  hideZeroScores?: boolean;
}

function getFilterStorageKey(userId: string | undefined): string {
  return `dcg_kpi_dash_filters_v1:${(userId || "anon").trim().toLowerCase()}`;
}

function readSavedFilters(userId: string | undefined): SavedDashboardFilters {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(getFilterStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SavedDashboardFilters;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSavedFilters(userId: string | undefined, next: SavedDashboardFilters): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(getFilterStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedFilters(userId: string | undefined): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(getFilterStorageKey(userId));
  } catch {
    // Ignore
  }
}

function hasMenuPath(menus: MenuDto[], targetPath: string): boolean {
  const normalizedTarget = targetPath.trim().toLowerCase();
  const stack: MenuDto[] = [...menus];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node) continue;
    const rawUrl = String(node.url ?? "").trim().toLowerCase();
    if (rawUrl === normalizedTarget || rawUrl.startsWith(`${normalizedTarget}/`)) {
      return true;
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      stack.push(...node.children);
    }
  }
  return false;
}

function isPermissionError(cause: unknown): boolean {
  return cause instanceof ApiRequestError && (cause.status === 401 || cause.status === 403);
}

function computePeriodCountdown(period: StatisticalPeriodDto | null): DashboardPeriodCountdown | null {
  if (!period?.endDate?.trim()) return null;
  const raw = period.endDate.trim();
  let endMs = Date.parse(raw);
  if (!Number.isFinite(endMs)) return null;
  if (/T00:00:00(\.0+)?$/.test(raw)) {
    endMs += 86_399_999;
  }
  const diffMs = endMs - Date.now();
  const daysLeft = Math.ceil(diffMs / 86_400_000);
  if (daysLeft > 0) {
    return {
      label: `Còn ${daysLeft} ngày`,
      tone: daysLeft <= 5 ? "orange" : "blue",
    };
  }
  if (daysLeft === 0) {
    return { label: "Hết hạn hôm nay", tone: "orange" };
  }
  return { label: "Đã kết thúc", tone: "neutral" };
}

function normalizeIdentityToken(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function shortenPeriodLabel(raw: string, fallbackIndex: number): string {
  const clean = raw.trim();
  if (!clean) return `K${fallbackIndex + 1}`;
  const quarterMatch = /(?:quý|q)\s*([1-4])/i.exec(clean);
  if (quarterMatch) return `Q${quarterMatch[1]}`;
  const monthMatch = /(?:tháng|t)\s*(\d{1,2})/i.exec(clean);
  if (monthMatch) return `T${monthMatch[1]}`;
  if (/6\s*tháng\s*đầu|nửa\s*đầu/i.test(clean)) return "6T1";
  if (/6\s*tháng\s*cuối|nửa\s*cuối/i.test(clean)) return "6T2";
  const yearMatch = /\b(20\d{2})\b/.exec(clean);
  if (yearMatch) return yearMatch[1];
  return clean.length > 7 ? `${clean.slice(0, 6)}…` : clean;
}

function resolveApprovalStepRole(
  idx: number,
  displayStatus?: string | null,
): string {
  const displayClean = (displayStatus ?? "").trim();
  if (displayClean) {
    const stripped = displayClean.replace(/\s*đang duyệt$/i, "").trim();
    if (stripped && !/^đã đánh giá xong$/i.test(stripped) && !/^hoàn tất$/i.test(stripped)) {
      return stripped;
    }
  }
  return `Cấp duyệt ${idx + 1}`;
}

function buildApprovalNodes(
  evaluation: EvaluationDto,
  approvers: EvaluationApprover[],
): DashboardApprovalNode[] {
  const evalGroup = resolveEvaluationStatusGroup(evaluation.status);

  if (approvers.length > 0) {
    let foundCurrent = false;
    return approvers.slice(0, 6).map((step, idx) => {
      const roleLabel = resolveApprovalStepRole(idx, step.displayStatus);
      const actorName = step.userName?.trim() || roleLabel;

      if (step.isApprove || evalGroup === "done") {
        return {
          id: `${step.id}-${idx}`,
          actorName,
          roleLabel,
          state: "done",
          approvalDate: step.approvalDate,
        };
      }

      if (!foundCurrent) {
        foundCurrent = true;
        return {
          id: `${step.id}-${idx}`,
          actorName,
          roleLabel,
          state: evalGroup === "rejected" ? "rejected" : "current",
          approvalDate: step.approvalDate,
        };
      }

      return {
        id: `${step.id}-${idx}`,
        actorName,
        roleLabel,
        state: "pending",
        approvalDate: step.approvalDate,
      };
    });
  }

  // Fallback 3-step visual flow when upstream /steps returns empty
  const isDraft = isEditableEvaluationStatus(evaluation.status) && evalGroup !== "rejected";
  const isRejected = evalGroup === "rejected";
  const isDone = evalGroup === "done";

  return [
    {
      id: "self",
      actorName: evaluation.name?.trim() || "Tự đánh giá",
      roleLabel: "Nhân viên kê khai",
      state: isDraft ? "current" : isRejected ? "rejected" : "done",
      approvalDate: evaluation.submitDate,
    },
    {
      id: "review",
      actorName: evaluation.strDirectManager?.trim() || "Quản lý / HCNS",
      roleLabel: "Thẩm định & duyệt",
      state: isDone ? "done" : evalGroup === "waiting" ? "current" : "pending",
    },
    {
      id: "complete",
      actorName: "Hoàn tất kỳ KPI",
      roleLabel: "Chốt kết quả",
      state: isDone ? "done" : "pending",
    },
  ];
}

export function useDashboardData() {
  const { user } = useAuth();
  const { allMenus, isLoading: menusLoading } = useMyMenus();

  const canReviewManager = useMemo(
    () => !menusLoading && hasMenuPath(allMenus, "/manager/pending"),
    [allMenus, menusLoading],
  );
  const canReviewHr = useMemo(
    () => !menusLoading && hasMenuPath(allMenus, "/hr/pending"),
    [allMenus, menusLoading],
  );

  // Lookups & filters
  const [types, setTypes] = useState<StatisticalEvaluationTypeDto[]>([]);
  const [periods, setPeriods] = useState<StatisticalPeriodDto[]>([]);
  const [companies, setCompanies] = useState<StatisticalCompanyDto[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [hideZeroScores, setHideZeroScores] = useState(false);

  // Defaults tracking for "Đặt lại" reset chip
  const [defaultTypeId, setDefaultTypeId] = useState("");
  const [defaultPeriodId, setDefaultPeriodId] = useState("");
  const prevUserIdRef = useRef<string | undefined>(user?.id);

  // Loading & error states
  const [initialized, setInitialized] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(true);
  const [periodsBusy, setPeriodsBusy] = useState(false);
  const [statsBusy, setStatsBusy] = useState(false);
  const [loadedStatsKey, setLoadedStatsKey] = useState("");
  const [topBusy, setTopBusy] = useState(false);
  const [topUpdating, setTopUpdating] = useState(false);
  const [myBusy, setMyBusy] = useState(true);
  const [myHistoryBusy, setMyHistoryBusy] = useState(false);
  const [openPeriodsBusy, setOpenPeriodsBusy] = useState(true);
  const [notificationsBusy, setNotificationsBusy] = useState(true);

  const [statsRestricted, setStatsRestricted] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [periodStatsError, setPeriodStatsError] = useState("");
  const [leaderboardError, setLeaderboardError] = useState("");
  const [myError, setMyError] = useState("");
  const statsError = lookupError || periodStatsError || leaderboardError;

  // Datasets
  const [statusRows, setStatusRows] = useState<StatusStatRow[]>([]);
  const [scoreRows, setScoreRows] = useState<ScoreRankStatRow[]>([]);
  const [topRows, setTopRows] = useState<TopEmployeeStatRow[]>([]);
  const [myEvaluations, setMyEvaluations] = useState<EvaluationDto[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [myScoreDetail, setMyScoreDetail] = useState<KpiReportDetail | null>(null);
  const [openPeriodsCount, setOpenPeriodsCount] = useState(0);
  const [managerPendingCount, setManagerPendingCount] = useState(0);
  const [hrPendingCount, setHrPendingCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [notiRevision, setNotiRevision] = useState(0);
  const [selectedFlowEvalId, setSelectedFlowEvalId] = useState<number | null>(null);
  const [flowApprovers, setFlowApprovers] = useState<EvaluationApprover[]>([]);
  const [flowBusy, setFlowBusy] = useState(false);

  // Revisions & caches
  const [revision, setRevision] = useState(0);
  const periodCacheRef = useRef<Map<string, StatisticalPeriodDto[]>>(new Map());
  const periodSupportCacheRef = useRef<Map<string, PeriodSupportDto>>(new Map());
  const periodControllerRef = useRef<AbortController | null>(null);
  const hasLoadedTopPeriodRef = useRef("");

  // Persist user filter selections in sessionStorage after initial hydration
  useEffect(() => {
    if (!initialized) return;
    writeSavedFilters(user?.id, {
      typeId: selectedTypeId || undefined,
      periodId: selectedPeriodId || undefined,
      companyId: selectedCompanyId || undefined,
      hideZeroScores,
    });
  }, [initialized, user?.id, selectedTypeId, selectedPeriodId, selectedCompanyId, hideZeroScores]);

  // Effect 1: Personal KPI evaluations + open template periods (available to all authenticated users)
  useEffect(() => {
    const controller = new AbortController();
    setMyBusy(true);
    setOpenPeriodsBusy(true);
    setMyError("");

    Promise.allSettled([
      evaluationApi.getMyPaged({ page: 1, pageSize: 20, signal: controller.signal }),
      evaluationFormApi.getTemplatePeriods(controller.signal),
    ]).then(([myRes, openRes]) => {
      if (controller.signal.aborted) return;

      if (myRes.status === "fulfilled") {
        setMyEvaluations(myRes.value.items);
        setMyTotal(myRes.value.total || myRes.value.items.length);
      } else if (!isAbortError(myRes.reason)) {
        setMyError(getErrorMessage(myRes.reason, "Chưa tải được hồ sơ đánh giá cá nhân."));
      }
      setMyBusy(false);

      if (openRes.status === "fulfilled") {
        setOpenPeriodsCount(flattenTemplatePeriods(openRes.value).length);
      } else {
        setOpenPeriodsCount(0);
      }
      setOpenPeriodsBusy(false);
    });

    return () => controller.abort();
  }, [revision]);

  // Effect 1A: Recent KPI notifications (synced with header bell via NOTIFICATIONS_CHANGED_EVENT)
  useEffect(() => {
    const controller = new AbortController();
    setNotificationsBusy(true);

    notificationApi
      .get({ page: 1, pageSize: 4, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setRecentNotifications(res.items.slice(0, 4));
        setUnreadNotificationsCount(res.unreadCount);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRecentNotifications([]);
        setUnreadNotificationsCount(0);
      })
      .finally(() => {
        if (!controller.signal.aborted) setNotificationsBusy(false);
      });

    return () => controller.abort();
  }, [revision, notiRevision]);

  useEffect(
    () => subscribeAppEvent(NOTIFICATIONS_CHANGED_EVENT, () => setNotiRevision((v) => v + 1)),
    [],
  );

  // Effect 1B: Role-gated pending review counts (only fires when user has menu permission)
  useEffect(() => {
    if (!canReviewManager && !canReviewHr) {
      setManagerPendingCount(0);
      setHrPendingCount(0);
      return;
    }

    const controller = new AbortController();
    const tasks: Array<Promise<void>> = [];

    if (canReviewManager) {
      tasks.push(
        pendingEvaluationApi
          .get({
            page: 1,
            pageSize: 1,
            level: UserRoleSystem.ManagerMid,
            filters: EMPTY_PENDING_FILTERS,
            sortBy: "submittedDate_desc",
            signal: controller.signal,
          })
          .then((res) => {
            if (!controller.signal.aborted) {
              setManagerPendingCount(res.total || res.items.length);
            }
          })
          .catch(() => {
            if (!controller.signal.aborted) setManagerPendingCount(0);
          }),
      );
    } else {
      setManagerPendingCount(0);
    }

    if (canReviewHr) {
      tasks.push(
        pendingEvaluationApi
          .get({
            page: 1,
            pageSize: 1,
            level: UserRoleSystem.HR,
            filters: EMPTY_PENDING_FILTERS,
            sortBy: "submittedDate_desc",
            signal: controller.signal,
          })
          .then((res) => {
            if (!controller.signal.aborted) {
              setHrPendingCount(res.total || res.items.length);
            }
          })
          .catch(() => {
            if (!controller.signal.aborted) setHrPendingCount(0);
          }),
      );
    } else {
      setHrPendingCount(0);
    }

    void Promise.allSettled(tasks);
    return () => controller.abort();
  }, [canReviewManager, canReviewHr, revision]);

  // Effect 1C: Personal KPI score history across periods
  useEffect(() => {
    const userId = user?.id?.trim();
    if (!userId || !selectedTypeId) {
      setMyScoreDetail(null);
      setMyHistoryBusy(false);
      return;
    }

    const parsedTypeId = Number(selectedTypeId);
    if (!Number.isFinite(parsedTypeId)) {
      setMyScoreDetail(null);
      setMyHistoryBusy(false);
      return;
    }

    const controller = new AbortController();
    setMyHistoryBusy(true);

    (async () => {
      try {
        let support = periodSupportCacheRef.current.get(selectedTypeId) ?? null;
        if (!support) {
          support = await kpiReportApi.getPeriodsSupport(selectedTypeId, controller.signal);
          if (!controller.signal.aborted && support) {
            periodSupportCacheRef.current.set(selectedTypeId, support);
          }
        }
        if (controller.signal.aborted) return;

        const detail = await kpiReportApi.getDetail(
          userId,
          {
            Keyword: null,
            EvaluationTypeId: parsedTypeId,
            periodType: null,
            periods: support,
            CompanyId: null,
            DepartmentId: null,
            JobPositionId: null,
            FromMonth: null,
            ToMonth: null,
            FromQuarter: null,
            ToQuarter: null,
            FromYear: null,
            ToYear: null,
            FromHalfYear: null,
            ToHalfYear: null,
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setMyScoreDetail(detail);
        }
      } catch {
        if (!controller.signal.aborted) {
          setMyScoreDetail(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setMyHistoryBusy(false);
        }
      }
    })();

    return () => controller.abort();
  }, [user?.id, selectedTypeId, revision]);

  // Effect 2: Lookups (types, companies, default/restored open periods)
  useEffect(() => {
    const controller = new AbortController();
    periodControllerRef.current?.abort();
    periodCacheRef.current.clear();

    const userChanged = prevUserIdRef.current !== user?.id;
    prevUserIdRef.current = user?.id;
    if (userChanged) {
      setInitialized(false);
      setSelectedTypeId("");
      setSelectedPeriodId("");
      setSelectedCompanyId("");
      setDefaultTypeId("");
      setDefaultPeriodId("");
      setLoadedStatsKey("");
      hasLoadedTopPeriodRef.current = "";
    }

    setPeriodsBusy(false);
    setLookupBusy(true);
    setLookupError("");
    setPeriodStatsError("");
    setLeaderboardError("");
    setStatsRestricted(false);

    const saved = readSavedFilters(user?.id);
    if (typeof saved.hideZeroScores === "boolean") {
      setHideZeroScores(saved.hideZeroScores);
    } else if (userChanged) {
      setHideZeroScores(false);
    }

    Promise.allSettled([
      statisticsApi.getEvaluationTypes(controller.signal),
      statisticsApi.getCompanies(controller.signal),
    ]).then(async ([typeRes, companyRes]) => {
      if (controller.signal.aborted) return;

      const parsedTypes = typeRes.status === "fulfilled" ? typeRes.value : [];
      const parsedCompanies = companyRes.status === "fulfilled" ? companyRes.value : [];
      setTypes(parsedTypes);
      setCompanies(parsedCompanies);

      const rejected = [typeRes, companyRes].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (rejected?.status === "rejected") {
        if (isPermissionError(rejected.reason)) {
          setStatsRestricted(true);
        } else {
          setLookupError(getErrorMessage(rejected.reason, "Chưa tải đủ bộ lọc thống kê."));
        }
      }

      const nextDefaultTypeId = pickDefaultTypeId(parsedTypes);
      setDefaultTypeId(nextDefaultTypeId);

      const restoredTypeId =
        saved.typeId && parsedTypes.some((t) => String(t.id) === saved.typeId)
          ? saved.typeId
          : nextDefaultTypeId;

      const restoredCompanyId =
        saved.companyId && parsedCompanies.some((c) => String(c.id) === saved.companyId)
          ? saved.companyId
          : "";
      setSelectedCompanyId(restoredCompanyId);

      if (!restoredTypeId) {
        setSelectedTypeId("");
        setPeriods([]);
        setSelectedPeriodId("");
        setDefaultPeriodId("");
        setInitialized(true);
        setLookupBusy(false);
        return;
      }

      try {
        const openPeriods = await statisticsApi.getOpenPeriods(restoredTypeId, controller.signal);
        if (controller.signal.aborted) return;
        periodCacheRef.current.set(restoredTypeId, openPeriods);
        const nextDefaultPeriodId = pickDefaultPeriodId(openPeriods);
        if (restoredTypeId === nextDefaultTypeId) {
          setDefaultPeriodId(nextDefaultPeriodId);
        }
        const restoredPeriodId =
          saved.periodId && openPeriods.some((p) => String(p.id) === saved.periodId)
            ? saved.periodId
            : nextDefaultPeriodId;

        setSelectedTypeId(restoredTypeId);
        setPeriods(openPeriods);
        setSelectedPeriodId(restoredPeriodId);
      } catch (cause: unknown) {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setSelectedTypeId(restoredTypeId);
          setPeriods([]);
          setSelectedPeriodId("");
          if (isPermissionError(cause)) {
            setStatsRestricted(true);
          } else {
            setLookupError(getErrorMessage(cause, "Không tải được danh sách kỳ đánh giá."));
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setInitialized(true);
          setLookupBusy(false);
        }
      }
    });

    return () => controller.abort();
  }, [user?.id, revision]);

  // Effect 3: Org-wide status & score-rank stats for selected period
  const statsKey = selectedPeriodId ? `${selectedPeriodId}:${revision}` : "";
  const statsAwaitingFetch = Boolean(statsKey && loadedStatsKey !== statsKey);
  useEffect(() => {
    if (!initialized || !selectedPeriodId) {
      setStatusRows([]);
      setScoreRows([]);
      setPeriodStatsError("");
      setStatsBusy(false);
      setLoadedStatsKey("");
      return;
    }

    const controller = new AbortController();
    const requestKey = `${selectedPeriodId}:${revision}`;
    setStatsBusy(true);
    setPeriodStatsError("");

    Promise.allSettled([
      statisticsApi.getReviewByStatus(selectedPeriodId, controller.signal),
      statisticsApi.getReviewByScoreRank(selectedPeriodId, controller.signal),
    ]).then(([statusRes, scoreRes]) => {
      if (controller.signal.aborted) return;

      setStatusRows(statusRes.status === "fulfilled" ? statusRes.value : []);
      setScoreRows(scoreRes.status === "fulfilled" ? scoreRes.value : []);

      const failed = [statusRes, scoreRes].find(
        (res) => res.status === "rejected" && !isAbortError(res.reason),
      );
      if (failed?.status === "rejected") {
        if (isPermissionError(failed.reason)) {
          setStatsRestricted(true);
        } else {
          setPeriodStatsError(
            getErrorMessage(failed.reason, "Chưa tải được dữ liệu tiến độ KPI."),
          );
        }
      }

      setLoadedStatsKey(requestKey);
      setStatsBusy(false);
    });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, revision]);

  // Effect 4: Top 10 Employee Leaderboard (server-side company filter)
  useEffect(() => {
    if (!initialized || !selectedPeriodId) {
      hasLoadedTopPeriodRef.current = "";
      setTopRows([]);
      setLeaderboardError("");
      setTopBusy(false);
      setTopUpdating(false);
      return;
    }

    const controller = new AbortController();
    const requestKey = `${selectedPeriodId}:${revision}`;
    const samePeriod = hasLoadedTopPeriodRef.current === requestKey;

    setLeaderboardError("");
    if (samePeriod) {
      setTopUpdating(true);
      setTopBusy(false);
    } else {
      setTopBusy(true);
      setTopUpdating(false);
    }

    const companyIds = selectedCompanyId ? [selectedCompanyId] : [];

    statisticsApi
      .getTopEmployeeScores(selectedPeriodId, companyIds, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        hasLoadedTopPeriodRef.current = requestKey;
        setTopRows(rows);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        if (!samePeriod) setTopRows([]);
        if (isPermissionError(cause)) {
          setStatsRestricted(true);
        } else {
          setLeaderboardError(getErrorMessage(cause, "Chưa tải được bảng xếp hạng nhân viên."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setTopBusy(false);
          setTopUpdating(false);
        }
      });

    return () => controller.abort();
  }, [initialized, selectedPeriodId, selectedCompanyId, revision]);

  useEffect(() => {
    return () => {
      periodControllerRef.current?.abort();
    };
  }, []);

  // Handlers
  const onTypeChange = useCallback(
    async (nextTypeId: string) => {
      if (!nextTypeId || nextTypeId === selectedTypeId) return;
      periodControllerRef.current?.abort();
      setSelectedTypeId(nextTypeId);
      setSelectedCompanyId("");
      setLookupError("");
      setPeriodStatsError("");
      setLeaderboardError("");

      const cached = periodCacheRef.current.get(nextTypeId);
      if (cached) {
        setPeriods(cached);
        setSelectedPeriodId(pickDefaultPeriodId(cached));
        setPeriodsBusy(false);
        return;
      }

      const controller = new AbortController();
      periodControllerRef.current = controller;
      setPeriodsBusy(true);
      setPeriods([]);
      setSelectedPeriodId("");

      try {
        const openPeriods = await statisticsApi.getOpenPeriods(nextTypeId, controller.signal);
        if (controller.signal.aborted) return;
        periodCacheRef.current.set(nextTypeId, openPeriods);
        setPeriods(openPeriods);
        setSelectedPeriodId(pickDefaultPeriodId(openPeriods));
      } catch (cause: unknown) {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setPeriods([]);
          setSelectedPeriodId("");
          setLookupError(getErrorMessage(cause, "Không tải được kỳ đánh giá."));
        }
      } finally {
        if (!controller.signal.aborted) setPeriodsBusy(false);
      }
    },
    [selectedTypeId],
  );

  const onPeriodChange = useCallback((nextPeriodId: string) => {
    if (!nextPeriodId) return;
    setSelectedCompanyId("");
    setSelectedPeriodId(nextPeriodId);
  }, []);

  const onCompanyChange = useCallback((nextCompanyId: string) => {
    setSelectedCompanyId(nextCompanyId || "");
  }, []);

  const onToggleCompany = useCallback((companyId: number) => {
    const idStr = String(companyId);
    setSelectedCompanyId((prev) => (prev === idStr ? "" : idStr));
  }, []);

  const onToggleHideZero = useCallback(() => {
    setHideZeroScores((prev) => !prev);
  }, []);

  const onResetFilters = useCallback(async () => {
    clearSavedFilters(user?.id);
    setSelectedCompanyId("");
    setHideZeroScores(false);

    if (!defaultTypeId) return;

    if (selectedTypeId !== defaultTypeId) {
      await onTypeChange(defaultTypeId);
    } else if (defaultPeriodId && selectedPeriodId !== defaultPeriodId) {
      setSelectedPeriodId(defaultPeriodId);
    }
  }, [defaultPeriodId, defaultTypeId, onTypeChange, selectedPeriodId, selectedTypeId, user?.id]);

  const onRefresh = useCallback(() => {
    hasLoadedTopPeriodRef.current = "";
    periodCacheRef.current.clear();
    periodSupportCacheRef.current.clear();
    setRevision((prev) => prev + 1);
  }, []);

  const onMarkNotificationRead = useCallback((id: number) => {
    setRecentNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    );
    setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    void notificationApi.markRead(id).catch(() => {
      // Event refresh will reconcile on error
    });
  }, []);

  // Derived data
  const companyMap = useMemo(() => buildCompanyMap(companies), [companies]);

  const selectedType = useMemo(
    () => types.find((t) => String(t.id) === selectedTypeId) ?? null,
    [types, selectedTypeId],
  );

  const selectedPeriod = useMemo(
    () => periods.find((p) => String(p.id) === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  const countdown = useMemo(() => computePeriodCountdown(selectedPeriod), [selectedPeriod]);

  const isDefaultFilters = useMemo(() => {
    if (selectedCompanyId) return false;
    if (hideZeroScores) return false;
    if (defaultTypeId && selectedTypeId !== defaultTypeId) return false;
    if (defaultPeriodId && selectedPeriodId !== defaultPeriodId) return false;
    return true;
  }, [defaultPeriodId, defaultTypeId, hideZeroScores, selectedCompanyId, selectedPeriodId, selectedTypeId]);

  const filteredStatusRows = useMemo(() => {
    if (!selectedCompanyId) return statusRows;
    const idNum = Number(selectedCompanyId);
    return statusRows.filter((row) => row.companyId === idNum);
  }, [statusRows, selectedCompanyId]);

  const filteredScoreRows = useMemo(() => {
    if (!selectedCompanyId) return scoreRows;
    const idNum = Number(selectedCompanyId);
    return scoreRows.filter((row) => row.companyId === idNum);
  }, [scoreRows, selectedCompanyId]);

  const kpiSummary = useMemo(
    () =>
      computeKpiSummary(
        filteredStatusRows,
        filteredScoreRows,
        companies.length,
        selectedCompanyId ? 1 : 0,
      ),
    [filteredStatusRows, filteredScoreRows, companies.length, selectedCompanyId],
  );

  const statusToneCounts = useMemo(() => {
    let reviewing = 0;
    let draft = 0;
    let done = 0;
    let rejected = 0;
    for (const row of filteredStatusRows) {
      const count = Number(row.count) || 0;
      if (count <= 0) continue;
      const tone = classifyStatusTone(row.status, row.statusOrder);
      if (tone === "reviewing") reviewing += count;
      else if (tone === "draft") draft += count;
      else if (tone === "done") done += count;
      else rejected += count;
    }
    return { reviewing, draft, done, rejected };
  }, [filteredStatusRows]);

  const userIdentityTokens = useMemo(() => {
    const tokens = new Set<string>();
    const candidates = [user?.id, user?.username, user?.fullName];
    for (const item of candidates) {
      const norm = normalizeIdentityToken(item);
      if (norm) tokens.add(norm);
    }
    return tokens;
  }, [user]);

  const rankedRaw = useMemo(
    () => rankTopEmployees(topRows, companyMap),
    [topRows, companyMap],
  );

  const leaderboardAnalytics = useMemo(
    () => computeLeaderboardAnalytics(rankedRaw, new Map()),
    [rankedRaw],
  );

  const leaderboardEntries = useMemo<DashboardLeaderboardEntry[]>(() => {
    const leaderScore = leaderboardAnalytics.topScore;
    return rankedRaw.map((emp) => {
      const empId = normalizeIdentityToken(emp.userId);
      const empCode = normalizeIdentityToken(emp.systemCode);
      const isCurrentUser =
        (Boolean(empId) && userIdentityTokens.has(empId)) ||
        (Boolean(empCode) && userIdentityTokens.has(empCode));
      return {
        ...emp,
        isCurrentUser,
        deltaFromLeader: emp.totalScore - leaderScore,
      };
    });
  }, [rankedRaw, leaderboardAnalytics.topScore, userIdentityTokens]);

  const myTopEntry = useMemo(
    () => leaderboardEntries.find((emp) => emp.isCurrentUser) ?? null,
    [leaderboardEntries],
  );

  const companyStandings = useMemo<DashboardCompanyStanding[]>(() => {
    const grouped = groupCompanyStatusStats(statusRows, companyMap);
    const excellentByCompany = new Map<number, number>();
    for (const row of scoreRows) {
      if ((row.rank ?? "").trim() === "1.0") {
        excellentByCompany.set(
          row.companyId,
          (excellentByCompany.get(row.companyId) ?? 0) + (Number(row.count) || 0),
        );
      }
    }

    return grouped
      .map((agg) => ({
        company: agg.company,
        total: agg.total,
        doneCount: agg.byTone.done,
        completionPct: agg.total > 0 ? (agg.byTone.done / agg.total) * 100 : 0,
        excellentCount: excellentByCompany.get(agg.company.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.completionPct - a.completionPct ||
          b.doneCount - a.doneCount ||
          b.total - a.total ||
          a.company.name.localeCompare(b.company.name, "vi"),
      );
  }, [statusRows, scoreRows, companyMap]);

  const scoreTiers = useMemo<DashboardScoreTierItem[]>(() => {
    const counts = new Map<string, number>();
    let total = 0;

    for (const row of filteredScoreRows) {
      const count = Number(row.count) || 0;
      if (count <= 0) continue;
      total += count;
      const key = (row.rank ?? "").trim() || "unranked";
      counts.set(key, (counts.get(key) ?? 0) + count);
    }

    const tierMap = new Map(CORE_SCORE_TIERS.map((t) => [t.rank, t]));
    const fixedSet = new Set<string>(FIXED_SCORE_ORDER);
    const extraKeys = Array.from(counts.keys())
      .filter((key) => !fixedSet.has(key))
      .sort((a, b) => {
        const na = Number.parseFloat(a.replace(",", "."));
        const nb = Number.parseFloat(b.replace(",", "."));
        if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return nb - na;
        return a.localeCompare(b, "vi");
      });

    const orderedKeys: string[] = [
      ...FIXED_SCORE_ORDER.filter((key) => key !== "unranked"),
      ...extraKeys,
      "unranked",
    ];

    const rows = orderedKeys
      .map((key) => {
        const count = counts.get(key) ?? 0;
        return {
          key,
          label: resolveScoreTierLabel(key, tierMap),
          count,
          sharePct: total > 0 ? (count / total) * 100 : 0,
          barPct: 0,
          tone: resolveScoreTierTone(key),
        };
      })
      .filter((item) => item.count > 0 || total === 0);

    const maxCount = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((item) => ({
      ...item,
      barPct: item.count > 0 ? Math.max(4, (item.count / maxCount) * 100) : 0,
    }));
  }, [filteredScoreRows]);

  const mySummary = useMemo<DashboardPersonalSummary>(() => {
    let doneCount = 0;
    let waitingCount = 0;
    let draftCount = 0;
    let rejectedCount = 0;

    for (const item of myEvaluations) {
      const group = resolveEvaluationStatusGroup(item.status);
      if (group === "done") doneCount += 1;
      else if (group === "waiting") waitingCount += 1;
      else if (group === "rejected") rejectedCount += 1;
      else draftCount += 1;
    }

    const sorted = [...myEvaluations].sort((a, b) => {
      const ta = a.submitDate ? Date.parse(a.submitDate) : 0;
      const tb = b.submitDate ? Date.parse(b.submitDate) : 0;
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0) || b.id - a.id;
    });

    const denominator = myEvaluations.length;
    return {
      total: myTotal || denominator,
      doneCount,
      waitingCount,
      draftCount,
      rejectedCount,
      completionPct: denominator > 0 ? (doneCount / denominator) * 100 : 0,
      latest: sorted[0] ?? null,
      recent: sorted.slice(0, 3),
    };
  }, [myEvaluations, myTotal]);

  const myScoreHistory = useMemo<DashboardPersonalScoreHistory>(() => {
    if (!myScoreDetail || !Array.isArray(myScoreDetail.periods)) {
      return { points: [], latestScore: null };
    }
    const count = Math.min(myScoreDetail.periods.length, myScoreDetail.scores.length);
    const allPoints = [];
    for (let i = 0; i < count; i += 1) {
      const score = Number(myScoreDetail.scores[i]);
      if (!Number.isFinite(score)) continue;
      const label = String(myScoreDetail.periods[i] ?? "").trim() || `Kỳ ${i + 1}`;
      allPoints.push({
        label,
        shortLabel: shortenPeriodLabel(label, i),
        score: Math.max(0, Math.min(100, score)),
      });
    }
    const recentPoints = allPoints.slice(-5);
    return {
      points: recentPoints,
      latestScore: recentPoints.length > 0 ? recentPoints[recentPoints.length - 1].score : null,
    };
  }, [myScoreDetail]);

  // Actionable inbox items tailored to current user's real state + permissions
  const actionItems = useMemo<DashboardActionItem[]>(() => {
    const items: DashboardActionItem[] = [];

    const rejectedEvals = myEvaluations.filter(
      (ev) => resolveEvaluationStatusGroup(ev.status) === "rejected",
    );
    if (rejectedEvals.length > 0) {
      const first = rejectedEvals[0];
      const directHref =
        rejectedEvals.length === 1 && first.evalPeriodTemplateId && first.evalPeriodTemplateId > 0
          ? `/kpievaluation/${first.evalPeriodTemplateId}`
          : "/my/evaluation";
      items.push({
        id: "action-rejected",
        kind: "rejected",
        tone: "red",
        title:
          rejectedEvals.length === 1
            ? "1 phiếu KPI bị trả lại"
            : `${rejectedEvals.length} phiếu KPI bị trả lại`,
        subtitle: first.templateName || first.period || "Cần chỉnh sửa & gửi duyệt lại",
        count: rejectedEvals.length,
        ctaLabel: directHref === "/my/evaluation" ? "Xem danh sách" : "Mở sửa ngay",
        href: directHref,
      });
    }

    const draftEvals = myEvaluations.filter(
      (ev) =>
        isEditableEvaluationStatus(ev.status) &&
        resolveEvaluationStatusGroup(ev.status) !== "rejected",
    );
    if (draftEvals.length > 0) {
      const first = draftEvals[0];
      const directHref =
        draftEvals.length === 1 && first.evalPeriodTemplateId && first.evalPeriodTemplateId > 0
          ? `/kpievaluation/${first.evalPeriodTemplateId}`
          : "/my/evaluation";
      items.push({
        id: "action-draft",
        kind: "draft",
        tone: "blue",
        title:
          draftEvals.length === 1
            ? "1 phiếu đang lưu nháp"
            : `${draftEvals.length} phiếu đang lưu nháp`,
        subtitle: first.templateName || first.period || "Hoàn thiện và gửi phê duyệt",
        count: draftEvals.length,
        ctaLabel: directHref === "/my/evaluation" ? "Xem danh sách" : "Tiếp tục làm",
        href: directHref,
      });
    }

    if (canReviewManager && managerPendingCount > 0) {
      items.push({
        id: "action-manager-pending",
        kind: "manager_pending",
        tone: "orange",
        title: `${managerPendingCount} hồ sơ chờ duyệt QLTT`,
        subtitle: "Danh sách nhân sự trực thuộc cần đánh giá",
        count: managerPendingCount,
        ctaLabel: "Duyệt ngay",
        href: "/manager/pending",
      });
    }

    if (canReviewHr && hrPendingCount > 0) {
      items.push({
        id: "action-hr-pending",
        kind: "hr_pending",
        tone: "purple",
        title: `${hrPendingCount} hồ sơ chờ duyệt HR`,
        subtitle: "Phiếu đã qua quản lý, chờ HCNS phê duyệt",
        count: hrPendingCount,
        ctaLabel: "Kiểm duyệt",
        href: "/hr/pending",
      });
    }

    return items;
  }, [canReviewHr, canReviewManager, hrPendingCount, managerPendingCount, myEvaluations]);

  const activeFlowEval = useMemo<EvaluationDto | null>(() => {
    if (mySummary.recent.length === 0) return null;
    if (selectedFlowEvalId !== null) {
      const matched = mySummary.recent.find((item) => item.id === selectedFlowEvalId);
      if (matched) return matched;
    }
    return mySummary.recent[0];
  }, [mySummary.recent, selectedFlowEvalId]);

  // Effect 1D: Load live approval steps for the active recent evaluation
  const activeFlowEvalId = activeFlowEval?.id ?? null;
  useEffect(() => {
    if (!activeFlowEvalId) {
      setFlowApprovers([]);
      setFlowBusy(false);
      return;
    }

    const controller = new AbortController();
    setFlowBusy(true);

    generalHrEvaluationApi
      .getApprovers(activeFlowEvalId, controller.signal)
      .then((steps) => {
        if (!controller.signal.aborted) {
          setFlowApprovers(steps);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFlowApprovers([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setFlowBusy(false);
        }
      });

    return () => controller.abort();
  }, [activeFlowEvalId, revision]);

  const latestFlow = useMemo<DashboardLatestFlowSummary | null>(() => {
    if (!activeFlowEval) return null;
    const nodes = buildApprovalNodes(activeFlowEval, flowApprovers);
    const totalSteps = Math.max(1, nodes.length);
    const completedSteps = nodes.filter((n) => n.state === "done").length;
    const editable =
      isEditableEvaluationStatus(activeFlowEval.status) &&
      Boolean(activeFlowEval.evalPeriodTemplateId && activeFlowEval.evalPeriodTemplateId > 0);
    const href = editable
      ? `/kpievaluation/${activeFlowEval.evalPeriodTemplateId}`
      : `/evaluationDetail/${activeFlowEval.id}`;

    return {
      evaluationId: activeFlowEval.id,
      title: activeFlowEval.templateName || activeFlowEval.period || `Phiếu #${activeFlowEval.id}`,
      period: activeFlowEval.period || "Kỳ đánh giá",
      status: activeFlowEval.status,
      displayStatus: activeFlowEval.displayStatus ?? null,
      submitDate: activeFlowEval.submitDate,
      href,
      editable,
      completedSteps,
      totalSteps,
      progressPct: (completedSteps / totalSteps) * 100,
      nodes,
    };
  }, [activeFlowEval, flowApprovers]);

  const typeOptions = useMemo<SelectOption[]>(
    () => types.map((t) => ({ value: String(t.id), label: t.name })),
    [types],
  );

  const periodOptions = useMemo<SelectOption[]>(
    () => periods.map((p) => ({ value: String(p.id), label: p.name })),
    [periods],
  );

  const availableCompanies = useMemo(
    () => deriveCompaniesFromStatsRows(statusRows, scoreRows, companyMap),
    [companyMap, scoreRows, statusRows],
  );

  // Clear stale saved companyId if it has no data in the loaded period (including empty periods)
  useEffect(() => {
    if (
      !initialized ||
      lookupBusy ||
      periodsBusy ||
      statsBusy ||
      statsAwaitingFetch ||
      !selectedCompanyId
    ) {
      return;
    }
    const existsInPeriod = availableCompanies.some((c) => String(c.id) === selectedCompanyId);
    if (!existsInPeriod) {
      setSelectedCompanyId("");
    }
  }, [
    availableCompanies,
    initialized,
    lookupBusy,
    periodsBusy,
    selectedCompanyId,
    statsAwaitingFetch,
    statsBusy,
  ]);

  const companyOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: "Tất cả đơn vị" },
      ...availableCompanies.map((c) => ({
        value: String(c.id),
        label: c.shortName ? `${c.shortName} · ${c.companyName}` : c.companyName,
      })),
    ],
    [availableCompanies],
  );

  const anyBusy = lookupBusy || periodsBusy || statsBusy || topBusy || myBusy;

  return {
    user,
    typeOptions,
    periodOptions,
    companyOptions,
    selectedTypeId,
    selectedPeriodId,
    selectedCompanyId,
    hideZeroScores,
    isDefaultFilters,
    selectedType,
    selectedPeriod,
    countdown,
    lookupBusy,
    periodsBusy,
    statsBusy: lookupBusy || periodsBusy || statsBusy,
    leaderboardBusy: lookupBusy || periodsBusy || topBusy,
    topUpdating,
    myBusy,
    myHistoryBusy,
    openPeriodsBusy,
    notificationsBusy,
    flowBusy,
    anyBusy,
    statsRestricted,
    statsError,
    myError,
    kpiSummary,
    statusToneCounts,
    leaderboardEntries,
    leaderboardAnalytics,
    myTopEntry,
    companyStandings,
    scoreTiers,
    mySummary,
    myScoreHistory,
    actionItems,
    openPeriodsCount,
    latestFlow,
    recentNotifications,
    unreadNotificationsCount,
    onSelectFlowEval: setSelectedFlowEvalId,
    onTypeChange,
    onPeriodChange,
    onCompanyChange,
    onToggleCompany,
    onToggleHideZero,
    onResetFilters,
    onRefresh,
    onMarkNotificationRead,
  };
}
