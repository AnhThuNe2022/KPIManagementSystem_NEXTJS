import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import { evaluationLookupApi } from "@/features/evaluation/services/evaluationLookupApi";
import { employeeListApi } from "@/features/user/services/employeeListApi";
import { downloadFile, request } from "@/lib/http/request";
import { unwrapApiData, unwrapPagedResult, type ApiResponse } from "@/server/api/types";
import type {
  KpiReportDetail,
  KpiReportExportPayload,
  KpiReportFilterPayload,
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
    const paged = unwrapPagedResult(raw);
    return {
      total: paged.total,
      page: Number(data?.page ?? body.Page),
      pageSize: Number(data?.pageSize ?? body.PageSize),
      items: paged.items,
    };
  },

  async getDetail(
    userId: string,
    filters: KpiReportFilterPayload,
    signal?: AbortSignal,
  ): Promise<KpiReportDetail> {
    const query = new URLSearchParams({ userId });
    const raw = await request<KpiReportDetail | ApiResponse<KpiReportDetail>>(
      `/kpi/kpi-report-detail?${query.toString()}`,
      {
        method: "POST",
        body: JSON.stringify(filters),
        signal,
      },
    );
    const detail = unwrapApiData(raw);
    if (!detail || !Array.isArray(detail.periods) || !Array.isArray(detail.scores)) {
      throw new Error("Không tải được dữ liệu chi tiết các kỳ đánh giá.");
    }
    return detail;
  },

  async exportExcel(filter: KpiReportRequest, signal?: AbortSignal): Promise<number> {
    const exportFilter: KpiReportRequest = { ...filter, IsExportAll: true, Page: 1 };
    const result = await kpiReportApi.getReports(exportFilter, signal);
    if (!result.items.length) return 0;

    const payload: KpiReportExportPayload = {
      SummaryData: result.items,
      Filter: exportFilter,
    };

    await downloadFile("/kpi/export", "bao-cao-kpi.xlsx", {
      method: "POST",
      headers: {
        Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
      body: JSON.stringify(payload),
      signal,
    });

    return result.items.length;
  },
};
