import type { FormDefinitionDto, KPIEvaluationDto } from "@/features/evaluation/types";
import { downloadFile, request } from "@/lib/http/request";
import {
  unwrapApiData,
  unwrapPagedResult,
  type ApiResponse,
  type PagedApiPayload,
  type PagedResult,
} from "@/server/api/types";
import type {
  B2EmployeeMonthsUpdatePayload,
  B2ImportPreviewResponse,
  B2ImportPreviewRow,
  B2MonthExtraData,
  B2MonthScore,
  B2SalaryEvaluationRow,
  B2SalaryFilters,
  B2ScoreRule,
} from "../types";

const MAX_B2_PAGE_SIZE = 100;

function normalizeMonthEntry(raw: Partial<B2MonthScore> | undefined, month: number): B2MonthScore {
  const scoreRaw = raw?.totalScore;
  const totalScore =
    scoreRaw === null || scoreRaw === undefined || Number.isNaN(Number(scoreRaw))
      ? null
      : Number(scoreRaw);

  return {
    month,
    periodId: typeof raw?.periodId === "number" ? raw.periodId : null,
    templatePeriodId: typeof raw?.templatePeriodId === "number" ? raw.templatePeriodId : null,
    evaluationId: typeof raw?.evaluationId === "number" ? raw.evaluationId : null,
    totalScore,
    note: typeof raw?.note === "string" ? raw.note : "",
    extraData:
      raw?.extraData && typeof raw.extraData === "object" && !Array.isArray(raw.extraData)
        ? (raw.extraData as B2MonthExtraData)
        : {},
  };
}

function normalizeRow(row: B2SalaryEvaluationRow): B2SalaryEvaluationRow {
  const monthMap = new Map<number, B2MonthScore>();
  for (const m of Array.isArray(row.months) ? row.months : []) {
    if (typeof m?.month === "number" && m.month >= 1 && m.month <= 12) {
      monthMap.set(m.month, normalizeMonthEntry(m, m.month));
    }
  }
  const normalizedMonths: B2MonthScore[] = [];
  for (let m = 1; m <= 12; m += 1) {
    normalizedMonths.push(monthMap.get(m) ?? normalizeMonthEntry(undefined, m));
  }
  return {
    ...row,
    months: normalizedMonths,
  };
}

function buildFilterQuery(
  filters: B2SalaryFilters,
  extra?: { page?: number; pageSize?: number; month?: number },
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("Year", String(filters.year));
  if (extra?.month && extra.month >= 1 && extra.month <= 12) {
    params.set("Month", String(extra.month));
  }
  if (filters.companyId.trim()) {
    params.set("CompanyId", filters.companyId.trim());
  }
  if (filters.departmentId.trim()) {
    params.set("DepartmentId", filters.departmentId.trim());
  }
  if (filters.keyword.trim()) {
    params.set("Keyword", filters.keyword.trim());
  }
  if (typeof extra?.page === "number") {
    params.set("Page", String(Math.max(1, extra.page)));
  }
  if (typeof extra?.pageSize === "number") {
    params.set("PageSize", String(Math.min(MAX_B2_PAGE_SIZE, Math.max(1, extra.pageSize))));
  }
  return params;
}

function normalizePreviewRow(row: Partial<B2ImportPreviewRow>): B2ImportPreviewRow {
  return {
    rowNumber: Number(row.rowNumber ?? 0),
    userOrganizationId: typeof row.userOrganizationId === "number" ? row.userOrganizationId : null,
    systemCode: row.systemCode ?? null,
    companyCode: row.companyCode ?? null,
    companyId: typeof row.companyId === "number" ? row.companyId : null,
    employeeName: row.employeeName ?? null,
    companyName: row.companyName ?? null,
    departmentName: row.departmentName ?? null,
    jobTitle: row.jobTitle ?? null,
    note: row.note ?? null,
    currentNote: row.currentNote ?? null,
    monthValues: Array.isArray(row.monthValues) ? row.monthValues.map((v) => String(v ?? "")) : [],
    importMonth: typeof row.importMonth === "number" ? row.importMonth : null,
    evaluationPeriodStatus: row.evaluationPeriodStatus ?? null,
    extraData:
      row.extraData && typeof row.extraData === "object" && !Array.isArray(row.extraData)
        ? (row.extraData as B2MonthExtraData)
        : {},
    currentExtraData:
      row.currentExtraData &&
      typeof row.currentExtraData === "object" &&
      !Array.isArray(row.currentExtraData)
        ? (row.currentExtraData as B2MonthExtraData)
        : {},
    currentMonthValues: Array.isArray(row.currentMonthValues) ? row.currentMonthValues : [],
    changedMonths: Array.isArray(row.changedMonths)
      ? row.changedMonths.map(Number).filter((n) => Number.isInteger(n))
      : [],
    errors: Array.isArray(row.errors) ? row.errors.map(String).filter(Boolean) : [],
    hasP2Data: Boolean(row.hasP2Data),
    hasScores: Boolean(row.hasScores),
    hasChanges: Boolean(row.hasChanges),
    isValid: Boolean(row.isValid),
  };
}

export const b2SalaryApi = {
  async getP2EvaluationDetail(
    id: number,
    signal?: AbortSignal,
  ): Promise<KPIEvaluationDto> {
    const raw = await request<ApiResponse<KPIEvaluationDto> | KPIEvaluationDto>(
      `/b2-salary-evaluation/p2/${encodeURIComponent(String(id))}`,
      { signal },
    );
    const data = unwrapApiData(raw);
    if (!data || typeof data !== "object") {
      throw new Error("Không tìm thấy bản đánh giá lương P2.");
    }
    return {
      ...data,
      items: Array.isArray(data.items) ? data.items : [],
      extraData:
        data.extraData && typeof data.extraData === "object" && !Array.isArray(data.extraData)
          ? data.extraData
          : {},
    };
  },

  async getP2FormDefinitions(
    id: number,
    signal?: AbortSignal,
  ): Promise<FormDefinitionDto[]> {
    const raw = await request<
      | FormDefinitionDto[]
      | FormDefinitionDto
      | ApiResponse<FormDefinitionDto[] | FormDefinitionDto>
    >(`/b2-salary-evaluation/${encodeURIComponent(String(id))}/definition`, { signal });
    const data = unwrapApiData(raw);
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object") return [data as FormDefinitionDto];
    return [];
  },

  async list(
    filters: B2SalaryFilters,
    page: number,
    pageSize: number,
    signal?: AbortSignal,
    month?: number,
  ): Promise<PagedResult<B2SalaryEvaluationRow>> {
    const query = buildFilterQuery(filters, { page, pageSize, month });
    const raw = await request<PagedApiPayload<B2SalaryEvaluationRow>>(
      `/b2-salary-evaluation?${query.toString()}`,
      { signal },
    );
    const paged = unwrapPagedResult<B2SalaryEvaluationRow>(raw);
    return {
      ...paged,
      items: paged.items.map(normalizeRow),
    };
  },

  async getRules(signal?: AbortSignal): Promise<B2ScoreRule[]> {
    const raw = await request<B2ScoreRule[] | ApiResponse<B2ScoreRule[]>>(
      "/b2-salary-evaluation/rules",
      { signal },
    );
    const list = unwrapApiData(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((item): item is B2ScoreRule => Boolean(item && typeof item.htFactor === "string"))
      .map((item) => ({
        minScore: typeof item.minScore === "number" ? item.minScore : null,
        maxScore: typeof item.maxScore === "number" ? item.maxScore : null,
        minOperator: typeof item.minOperator === "string" ? item.minOperator : null,
        maxOperator: typeof item.maxOperator === "string" ? item.maxOperator : null,
        htFactor: item.htFactor.trim(),
        priority: typeof item.priority === "number" ? item.priority : 99,
      }))
      .sort((a, b) => a.priority - b.priority);
  },

  async updateEmployeeMonths(payload: B2EmployeeMonthsUpdatePayload): Promise<void> {
    await request("/b2-salary-evaluation/employee-months", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  exportTableExcel(
    filters: B2SalaryFilters,
    page: number,
    pageSize: number,
    signal?: AbortSignal,
  ): Promise<string> {
    const query = buildFilterQuery(filters, { page, pageSize });
    return downloadFile(
      `/b2-salary-evaluation/export?${query.toString()}`,
      `IMPORT_MAU_P2_${filters.year}.xlsx`,
      { signal },
    );
  },

  exportSummaryExcel(
    filters: B2SalaryFilters,
    month: number,
    signal?: AbortSignal,
  ): Promise<string> {
    const query = buildFilterQuery(filters, { month });
    const mm = String(month).padStart(2, "0");
    return downloadFile(
      `/b2-salary-evaluation/summary/export?${query.toString()}`,
      `BM_Summary_P2_${filters.year}_T${mm}.xlsx`,
      { signal },
    );
  },

  exportIndividualEvaluations(
    filters: B2SalaryFilters,
    selectedMonths: number[],
    signal?: AbortSignal,
  ): Promise<string> {
    return downloadFile(
      "/b2-salary-evaluation/ExportIndividualEvaluations",
      `P2_Evaluations_${filters.year}.zip`,
      {
        method: "POST",
        body: JSON.stringify({
          Filter: {
            Year: filters.year,
            CompanyId: filters.companyId.trim() ? Number(filters.companyId) : undefined,
            DepartmentId: filters.departmentId.trim() ? Number(filters.departmentId) : undefined,
            Keyword: filters.keyword.trim() || undefined,
          },
          SelectedMonths: selectedMonths,
        }),
        signal,
      },
    );
  },

  async previewImport(
    year: number,
    file: File,
    signal?: AbortSignal,
  ): Promise<B2ImportPreviewResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const raw = await request<
      Partial<B2ImportPreviewResponse> | ApiResponse<Partial<B2ImportPreviewResponse>>
    >(
      `/b2-salary-evaluation/import/preview?year=${encodeURIComponent(String(year))}`,
      {
        method: "POST",
        body: formData,
        signal,
      },
    );
    const data = unwrapApiData(raw);
    if (!data || typeof data.sessionId !== "string" || !data.sessionId.trim()) {
      throw new Error("Không nhận được dữ liệu kiểm tra tệp import P2.");
    }
    return {
      sessionId: data.sessionId.trim(),
      year: typeof data.year === "number" ? data.year : year,
      rows: Array.isArray(data.rows) ? data.rows.map(normalizePreviewRow) : [],
    };
  },

  async clearImportPreview(sessionId: string): Promise<void> {
    const clean = sessionId.trim();
    if (!clean) return;
    await request(`/b2-salary-evaluation/import/preview/${encodeURIComponent(clean)}`, {
      method: "DELETE",
    });
  },

  exportImportPreview(
    year: number,
    sessionId: string,
    selectedRows: number[],
    signal?: AbortSignal,
  ): Promise<string> {
    const params = new URLSearchParams({
      year: String(year),
      sessionId: sessionId.trim(),
    });
    return downloadFile(
      `/b2-salary-evaluation/import/preview/export?${params.toString()}`,
      `IMPORT_MAU_P2_${year}_PREVIEW.xlsx`,
      {
        method: "POST",
        body: JSON.stringify(selectedRows),
        signal,
      },
    );
  },

  async confirmImport(
    year: number,
    sessionId: string,
    selectedRows: number[],
  ): Promise<unknown> {
    const params = new URLSearchParams({ year: String(year) });
    // Backend .NET binds [FromQuery] year, [FromForm] sessionId, and [FromForm] selectedRows.
    const formData = new FormData();
    formData.append("sessionId", sessionId.trim());
    for (const rowNumber of selectedRows) {
      formData.append("selectedRows", String(rowNumber));
    }
    return request<unknown>(`/b2-salary-evaluation/import/confirm?${params.toString()}`, {
      method: "POST",
      body: formData,
    });
  },
};
