import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import { evaluationLookupApi } from "@/features/evaluation/services/evaluationLookupApi";
import { employeeListApi } from "@/features/user/services/employeeListApi";
import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";
import type {
  KpiReportRequest,
  KpiReportResponse,
  PeriodSupportDto,
} from "../types";

export const kpiReportApi = {
  getEvaluationTypes(signal?: AbortSignal) {
    return evaluationLookupApi.getTypes(signal);
  },

  async getPeriodsSupport(
    typeId: string | number,
    signal?: AbortSignal,
  ): Promise<PeriodSupportDto> {
    const raw = await request<PeriodSupportDto | ApiResponse<PeriodSupportDto>>(
      `/kpi-evaluation-periods/get-periods-support/${encodeURIComponent(String(typeId))}`,
      { signal },
    );
    const data = unwrapApiData(raw);
    return {
      hasMonth: Boolean(data?.hasMonth),
      hasQuarter: Boolean(data?.hasQuarter),
      hasYear: Boolean(data?.hasYear),
      hasHalfYear: Boolean(data?.hasHalfYear),
    };
  },

  getCompanies(signal?: AbortSignal) {
    return companyApi.getCompaniesByManager({ filters: {} }, signal);
  },

  getDepartments(companyId: string | number, signal?: AbortSignal) {
    return departmentApi.getAll(companyId, { signal });
  },

  getJobPositions(signal?: AbortSignal) {
    return employeeListApi.getJobPositions(signal);
  },

  async getReports(
    body: KpiReportRequest,
    signal?: AbortSignal,
  ): Promise<KpiReportResponse> {
    const raw = await request<KpiReportResponse | ApiResponse<KpiReportResponse>>(
      "/kpi/kpi-reports",
      {
        method: "POST",
        body: JSON.stringify(body),
        signal,
      },
    );
    const data = unwrapApiData(raw);
    return {
      total: Number(data?.total ?? 0),
      page: Number(data?.page ?? body.Page),
      pageSize: Number(data?.pageSize ?? body.PageSize),
      items: Array.isArray(data?.items) ? data.items : [],
    };
  },
};
