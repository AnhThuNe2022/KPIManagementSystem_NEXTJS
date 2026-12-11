import { downloadFile, request } from "@/lib/api/request";
import { companyApi } from "@/features/company/services/companyApi";
import type {
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatisticalEvaluationTypeDto,
  StatisticalPeriodDto,
  StatusStatRow,
  TopEmployeeStatRow,
} from "../types";

const EXCEL_ACCEPT_HEADER =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function unwrapArray<T>(response: T[] | { data?: T[] } | null | undefined): T[] {
  if (Array.isArray(response)) return response;
  if (response && typeof response === "object" && Array.isArray(response.data)) {
    return response.data;
  }
  return [];
}

export const statisticsApi = {
  async getEvaluationTypes(
    signal?: AbortSignal,
  ): Promise<StatisticalEvaluationTypeDto[]> {
    const response = await request<
      StatisticalEvaluationTypeDto[] | { data?: StatisticalEvaluationTypeDto[] }
    >("/kpi-evaluation-types/get-all", {
      method: "POST",
      body: JSON.stringify({
        Filters: {
          ishaveperiodmyeval: "true",
          isactive: "true",
        },
      }),
      signal,
    });
    return unwrapArray(response);
  },

  async getOpenPeriods(
    evaluationTypeId: string | number,
    signal?: AbortSignal,
  ): Promise<StatisticalPeriodDto[]> {
    const response = await request<
      StatisticalPeriodDto[] | { data?: StatisticalPeriodDto[] }
    >("/kpi-evaluation-periods/get-all", {
      method: "POST",
      body: JSON.stringify({
        Filters: {
          kpievaluationtypeid: String(evaluationTypeId),
          statusperiod: "1",
        },
      }),
      signal,
    });
    return unwrapArray(response);
  },

  async getCompanies(signal?: AbortSignal): Promise<StatisticalCompanyDto[]> {
    const response = await companyApi.getAll(signal);
    return unwrapArray(
      response as StatisticalCompanyDto[] | { data?: StatisticalCompanyDto[] },
    );
  },

  async getReviewByStatus(
    periodId: string | number,
    signal?: AbortSignal,
  ): Promise<StatusStatRow[]> {
    const response = await request<StatusStatRow[] | { data?: StatusStatRow[] }>(
      `/kpi/review-by-status?typeID=${encodeURIComponent(String(periodId))}`,
      { signal },
    );
    return unwrapArray(response);
  },

  async getReviewByScoreRank(
    periodId: string | number,
    signal?: AbortSignal,
  ): Promise<ScoreRankStatRow[]> {
    const response = await request<ScoreRankStatRow[] | { data?: ScoreRankStatRow[] }>(
      `/kpi/review-by-score-rank?typeID=${encodeURIComponent(String(periodId))}`,
      { signal },
    );
    return unwrapArray(response);
  },

  async getTopEmployeeScores(
    periodId: string | number,
    companyIds: readonly string[],
    signal?: AbortSignal,
  ): Promise<TopEmployeeStatRow[]> {
    const params = new URLSearchParams();
    params.set("typeID", String(periodId));
    for (const id of companyIds) {
      const clean = id.trim();
      if (clean) params.append("companyIds", clean);
    }

    const response = await request<
      TopEmployeeStatRow[] | { data?: TopEmployeeStatRow[] }
    >(`/kpi/top-employee-score?${params.toString()}`, { signal });
    return unwrapArray(response);
  },

  async exportEvaluationStatus(
    rows: readonly StatusStatRow[],
    filename = "thong-ke-trang-thai-kpi.xlsx",
    signal?: AbortSignal,
  ): Promise<void> {
    await downloadFile(
      "/export-file/evaluation-status",
      {
        method: "POST",
        headers: { Accept: EXCEL_ACCEPT_HEADER },
        body: JSON.stringify(rows),
        signal,
      },
      filename,
    );
  },

  async exportEvaluationScore(
    rows: readonly ScoreRankStatRow[],
    filename = "thong-ke-xep-loai-kpi.xlsx",
    signal?: AbortSignal,
  ): Promise<void> {
    await downloadFile(
      "/export-file/evaluation-score",
      {
        method: "POST",
        headers: { Accept: EXCEL_ACCEPT_HEADER },
        body: JSON.stringify(rows),
        signal,
      },
      filename,
    );
  },
};
