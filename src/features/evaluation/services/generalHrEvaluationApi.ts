import { request } from "@/lib/http/request";
import {
  unwrapApiData,
  unwrapPagedResult,
  type ApiResponse,
  type PagedResult,
} from "@/server/api/types";
import type {
  ApprovalHistoryEntry,
  EvaluationApprover,
  EvaluationStepAssignmentDto,
  GeneralHrEvaluationDto,
  GeneralHrFilters,
  ManageStepsRequest,
  StepSearchUserOption,
  TemplateStatusOption,
} from "../types";

function pickString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

function pickNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeStepAssignment(raw: Record<string, unknown>): EvaluationStepAssignmentDto {
  return {
    stepId: pickNumber(raw.stepId ?? raw.id) ?? 0,
    evaluationId: pickNumber(raw.evaluationId ?? raw.evalId) ?? 0,
    templateLevelId: pickNumber(raw.templateLevelId) ?? 0,
    userId: String(raw.userId ?? raw.userIdStr ?? "").trim(),
    userOrganizationId: pickNumber(raw.userOrganizationId),
    fullName: pickString(raw.fullName),
    userName: pickString(raw.userName),
    systemCode: pickString(raw.systemCode),
    status: (raw.status ?? raw.stepStatus ?? null) as string | number | null,
    statusName: pickString(raw.displayStatus ?? raw.statusName ?? raw.stepName),
    role: (raw.role ?? raw.roleId ?? null) as string | number | null,
    roleName: pickString(raw.roleDisplayName ?? raw.roleName),
    conditionStatus: pickString(raw.conditionStatus ?? raw.statusCondition),
    isApprove: Boolean(raw.isApprove),
    isRequired: Boolean(raw.isRequired ?? raw.isAllUserApproveRequired),
  };
}

function normalizeSearchUser(raw: Record<string, unknown>): StepSearchUserOption {
  const userId = String(raw.userId ?? "").trim();
  const fullName =
    pickString(raw.fullName) ?? pickString(raw.userName) ?? pickString(raw.systemCode) ?? userId;
  return {
    userId,
    userOrganizationId: pickNumber(raw.userOrganizationId ?? raw.id) ?? 0,
    fullName,
    userName: pickString(raw.userName),
    systemCode: pickString(raw.systemCode),
    employeeCode: pickString(raw.employeeCode),
    jobTitle: pickString(raw.jobTitle),
    companyName: pickString(raw.companyName),
    companyCode: pickString(raw.companyCode),
    departmentName: pickString(raw.departmentName),
  };
}

function extractStepRows(raw: unknown): EvaluationStepAssignmentDto[] {
  const unwrapped = unwrapApiData(raw as ApiResponse<unknown> | unknown);
  const rows = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped && typeof unwrapped === "object"
      ? ((unwrapped as Record<string, unknown>).steps ??
        (unwrapped as Record<string, unknown>).listSteps ??
        (unwrapped as Record<string, unknown>).items ??
        [])
      : [];
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
    .map(normalizeStepAssignment);
}

export interface ReviewerOption {
  id: string;
  fullName: string;
  systemCode: string | null;
}

export const generalHrEvaluationApi = {
  async getPaged(params: {
    page?: number;
    pageSize?: number;
    filters: GeneralHrFilters;
    totalStatusOptions?: number;
    signal?: AbortSignal;
  }): Promise<PagedResult<GeneralHrEvaluationDto>> {
    const { filters } = params;
    const totalOptionsCount = params.totalStatusOptions ?? 0;
    const isMatchAll =
      filters.statuses.length === 0 ||
      (totalOptionsCount > 0 && filters.statuses.length >= totalOptionsCount);

    const payload = {
      Page: params.page ?? 1,
      PageSize: params.pageSize ?? 10,
      Filters: {
        keyword: filters.keyword.trim() || undefined,
        companyid: filters.companyId.trim() || undefined,
        departmentid: filters.departmentId.trim() || undefined,
        userapprove: filters.reviewerId.trim() || undefined,
        evaluationtypeid: filters.typeId.trim() || undefined,
        periodid: filters.periodId.trim() || undefined,
        status: isMatchAll ? "" : filters.statuses.join(";"),
        ismatchall: isMatchAll ? "true" : "false",
        sortBy: "Id",
        sortOrder: "desc",
      },
    };

    const raw = await request<
      ApiResponse<PagedResult<GeneralHrEvaluationDto>> | PagedResult<GeneralHrEvaluationDto>
    >("/evaluation/paged", {
      method: "POST",
      body: JSON.stringify(payload),
      signal: params.signal,
    });
    return unwrapPagedResult(raw);
  },

  async getReviewers(signal?: AbortSignal): Promise<ReviewerOption[]> {
    const raw = await request<
      Array<{ id: string; fullName?: string | null; systemCode?: string | null }> |
      ApiResponse<Array<{ id: string; fullName?: string | null; systemCode?: string | null }>>
    >("/employeeinfor/get-user-by-filter?Filters[userapprove]=1", { signal });
    const unwrapped = unwrapApiData(raw);
    if (!Array.isArray(unwrapped)) return [];
    return unwrapped.map((item) => ({
      id: String(item.id),
      fullName: item.fullName?.trim() || String(item.id),
      systemCode: item.systemCode ?? null,
    }));
  },

  async getApprovalHistory(id: number, signal?: AbortSignal): Promise<ApprovalHistoryEntry[]> {
    const raw = await request<ApprovalHistoryEntry[] | ApiResponse<ApprovalHistoryEntry[]>>(
      `/evaluation/${id}/approval-history`,
      { signal },
    );
    const unwrapped = unwrapApiData(raw);
    return Array.isArray(unwrapped) ? unwrapped : [];
  },

  async getApprovers(id: number, signal?: AbortSignal): Promise<EvaluationApprover[]> {
    const raw = await request<EvaluationApprover[] | ApiResponse<EvaluationApprover[]>>(
      `/evaluation/${id}/steps`,
      { signal },
    );
    const unwrapped = unwrapApiData(raw);
    return Array.isArray(unwrapped) ? unwrapped : [];
  },

  getStatuses(templateId: number, signal?: AbortSignal): Promise<TemplateStatusOption[]> {
    return this.getTemplateLevels({ templateId }, signal);
  },

  async getTemplateLevels(
    params: { templatePeriodId?: number | null; templateId?: number | null },
    signal?: AbortSignal,
  ): Promise<TemplateStatusOption[]> {
    const query = new URLSearchParams();
    if (params.templatePeriodId && params.templatePeriodId > 0) {
      query.set("templateperiodid", String(params.templatePeriodId));
    } else if (params.templateId && params.templateId > 0) {
      query.set("templateid", String(params.templateId));
    } else {
      return [];
    }
    const raw = await request<TemplateStatusOption[] | ApiResponse<TemplateStatusOption[]>>(
      `/evaluation/statuses?${query.toString()}`,
      { signal },
    );
    const unwrapped = unwrapApiData(raw);
    return Array.isArray(unwrapped) ? unwrapped : [];
  },

  async generateEvaluationSteps(
    params: { templatePeriodId?: number | null; templateId?: number | null },
    signal?: AbortSignal,
  ): Promise<EvaluationStepAssignmentDto[]> {
    const query = new URLSearchParams();
    if (params.templatePeriodId && params.templatePeriodId > 0) {
      query.set("templatePeriodId", String(params.templatePeriodId));
    } else if (params.templateId && params.templateId > 0) {
      query.set("templateid", String(params.templateId));
    } else {
      return [];
    }

    const raw = await request<unknown>(
      `/kpievaluation/generate-evaluation-steps?${query.toString()}`,
      { signal },
    );
    return extractStepRows(raw);
  },

  async getStepsByEvaluation(
    evaluationId: number,
    signal?: AbortSignal,
  ): Promise<EvaluationStepAssignmentDto[]> {
    const raw = await request<unknown>(
      `/kpi/by-evaluation/${encodeURIComponent(String(evaluationId))}`,
      { signal },
    );
    return extractStepRows(raw);
  },

  async searchStepUsers(
    params: {
      page?: number;
      pageSize?: number;
      keyword: string;
      conditionStatus?: string | null;
      statusCondition?: string | number | null;
      roleCondition?: string | number | null;
    },
    signal?: AbortSignal,
  ): Promise<PagedResult<StepSearchUserOption>> {
    const filters: Record<string, string> = {
      keyword: params.keyword.trim(),
    };
    const conditionStatus = params.conditionStatus?.trim();
    if (conditionStatus) {
      filters.conditionstatus = conditionStatus;
    }
    const statusCondition =
      params.statusCondition !== null && params.statusCondition !== undefined
        ? String(params.statusCondition).trim()
        : "";
    if (statusCondition) {
      filters.status_condition = statusCondition;
    }
    const roleCondition =
      params.roleCondition !== null && params.roleCondition !== undefined
        ? String(params.roleCondition).trim()
        : "";
    if (roleCondition) {
      filters.role_condition = roleCondition;
    }

    const raw = await request<
      PagedResult<Record<string, unknown>> | ApiResponse<PagedResult<Record<string, unknown>>>
    >("/userorganizations/get-page-search", {
      method: "POST",
      body: JSON.stringify({
        Page: params.page ?? 1,
        Take: params.pageSize ?? 20,
        Filters: filters,
      }),
      signal,
    });
    const paged = unwrapPagedResult<Record<string, unknown>>(raw, {
      fallbackTotalToLength: true,
    });
    return {
      ...paged,
      items: paged.items.map(normalizeSearchUser),
    };
  },

  async manageSteps(payload: ManageStepsRequest): Promise<void> {
    const body: Record<string, unknown> = {
      EvaluationId: payload.evaluationId,
    };
    if (payload.add && payload.add.length > 0) {
      body.Add = payload.add.map((item) => ({
        TemplateLevelId: item.templateLevelId,
        UserId: item.userId,
        UserOrganizationId: item.userOrganizationId,
      }));
    }
    if (payload.update && payload.update.length > 0) {
      body.Update = payload.update.map((item) => ({
        StepId: item.stepId,
        TemplateLevelId: item.templateLevelId,
        UserId: item.userId,
        UserOrganizationId: item.userOrganizationId,
      }));
    }
    if (payload.delete && payload.delete.length > 0) {
      body.Delete = payload.delete.map((item) => ({
        StepId: item.stepId,
      }));
    }
    await request("/kpi/manage-steps", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  async changeStatus(params: { evalId: number; status: number; reason: string }): Promise<void> {
    await request("/evaluation/change-status", {
      method: "POST",
      body: JSON.stringify({
        EvalId: params.evalId,
        Status: params.status,
        Reason: params.reason.trim(),
      }),
    });
  },

  async remove(id: number): Promise<void> {
    await request(`/evaluation/${id}`, { method: "DELETE" });
  },
};
