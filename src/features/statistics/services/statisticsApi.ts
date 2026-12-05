import { companyApi } from "@/features/company/services/companyApi";
import { downloadFile, request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";
import type {
  ScoreRankStatRow,
  StatisticalCompanyDto,
  StatisticalEvaluationTypeDto,
  StatisticalPeriodDto,
  StatusStatRow,
  TopEmployeeStatRow,
} from "../types";

const EXCEL_ACCEPT = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function unwrapArray<T>(raw: T[] | ApiResponse<T[]> | null | undefined): T[] {
  const unwrapped = unwrapApiData(raw ?? null);
  return Array.isArray(unwrapped) ? unwrapped : [];
}

export const statisticsApi = {
  async getEvaluationTypes(signal?: AbortSignal): Promise<StatisticalEvaluationTypeDto[]> {
    const raw = await request<
      StatisticalEvaluationTypeDto[] | ApiResponse<StatisticalEvaluationTypeDto[]>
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
    return unwrapArray(raw);
  },

  async getOpenPeriods(
    evaluationTypeId: string | number,
    signal?: AbortSignal,
  ): Promise<StatisticalPeriodDto[]> {
    const raw = await request<StatisticalPeriodDto[] | ApiResponse<StatisticalPeriodDto[]>>(
      "/kpi-evaluation-periods/get-all",
      {
        method: "POST",
        body: JSON.stringify({
          Filters: {
            kpievaluationtypeid: String(evaluationTypeId),
            statusperiod: "1",
          },
        }),
        signal,
      },
    );
    return unwrapArray(raw);
  },

  async getCompanies(signal?: AbortSignal): Promise<StatisticalCompanyDto[]> {
    const rows = await companyApi.getAll(signal);
    return rows.map((c) => ({
      id: c.id,
      companyName: c.companyName,
      companyCode: c.companyCode,
      shortName: c.shortName,
      isActive: c.isActive,
    }));
  },

  async getReviewByStatus(
    periodId: string | number,
    signal?: AbortSignal,
  ): Promise<StatusStatRow[]> {
    const raw = await request<StatusStatRow[] | ApiResponse<StatusStatRow[]>>(
      `/kpi/review-by-status?typeID=${encodeURIComponent(String(periodId))}`,
      { signal },
    );
    return unwrapArray(raw);
  },

  async getReviewByScoreRank(
    periodId: string | number,
    signal?: AbortSignal,
  ): Promise<ScoreRankStatRow[]> {
    const raw = await request<ScoreRankStatRow[] | ApiResponse<ScoreRankStatRow[]>>(
      `/kpi/review-by-score-rank?typeID=${encodeURIComponent(String(periodId))}`,
      { signal },
    );
    return unwrapArray(raw);
  },

  async getTopEmployeeScores(
    periodId: string | number,
    companyIds: string[],
    signal?: AbortSignal,
  ): Promise<TopEmployeeStatRow[]> {
    const query = new URLSearchParams();
    query.set("typeID", String(periodId));
    for (const id of companyIds) {
      const trimmed = id.trim();
      if (trimmed) query.append("companyIds", trimmed);
    }
    const raw = await request<TopEmployeeStatRow[] | ApiResponse<TopEmployeeStatRow[]>>(
      `/kpi/top-employee-score?${query.toString()}`,
      { signal },
    );
    return unwrapArray(raw);
  },

  exportEvaluationStatus(
    rows: StatusStatRow[],
    fallbackFilename = "thong-ke-trang-thai-kpi.xlsx",
    signal?: AbortSignal,
  ): Promise<string> {
    return downloadFile("/export-file/evaluation-status", fallbackFilename, {
      method: "POST",
      headers: { Accept: EXCEL_ACCEPT },
      body: JSON.stringify(rows),
      signal,
    });
  },

  exportEvaluationScore(
    rows: ScoreRankStatRow[],
    fallbackFilename = "thong-ke-xep-loai-kpi.xlsx",
    signal?: AbortSignal,
  ): Promise<string> {
    return downloadFile("/export-file/evaluation-score", fallbackFilename, {
      method: "POST",
      headers: { Accept: EXCEL_ACCEPT },
      body: JSON.stringify(rows),
      signal,
    });
  },
};
