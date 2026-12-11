import { downloadFile, request } from "@/lib/api/request";
import { companyApi } from "@/features/company/services/companyApi";
import { departmentApi } from "@/features/department/services/departmentApi";
import { evaluationLookupApi } from "@/features/evaluation/services/evaluationLookupApi";
import type { JobPosition } from "@/features/user/types";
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

  async getPeriodsSupport(typeId: string | number, signal?: AbortSignal): Promise<PeriodSupportDto> {
    const response = await request<PeriodSupportDto | { data: PeriodSupportDto }>(
      `/kpi-evaluation-periods/get-periods-support/${encodeURIComponent(String(typeId))}`,
      { signal },
    );
    return "hasMonth" in response ? response : response.data;
  },

  getCompanies(signal?: AbortSignal) {
    return companyApi.getCompaniesByManager({ filters: {} }, signal);
  },

  getDepartments(companyId: string | number, signal?: AbortSignal) {
    return departmentApi.getAll(companyId, { signal });
  },

  async getJobPositions(signal?: AbortSignal): Promise<JobPosition[]> {
    const response = await request<JobPosition[] | { data: JobPosition[] }>("/jobposition", { signal });
    return Array.isArray(response) ? response : response.data;
  },

  async getReports(body: KpiReportRequest, signal?: AbortSignal): Promise<KpiReportResponse> {
    const response = await request<KpiReportResponse | { data: KpiReportResponse }>(
      "/kpi/kpi-reports",
      {
        method: "POST",
        body: JSON.stringify(body),
        signal,
      },
    );
    const data = "items" in response ? response : response.data;
    return {
      total: Number(data?.total ?? 0),
      page: Number(data?.page ?? body.Page),
      pageSize: Number(data?.pageSize ?? body.PageSize),
      items: Array.isArray(data?.items) ? data.items : [],
    };
  },

  async getDetail(userId: string, filters: KpiReportFilterPayload, signal?: AbortSignal) {
    const query = new URLSearchParams({ userId });
    const detail = await request<KpiReportDetail>("/kpi/kpi-report-detail?" + query, {
      method: "POST",
      body: JSON.stringify(filters),
      signal,
    });
    if (!Array.isArray(detail?.periods) || !Array.isArray(detail.scores)) {
      throw new Error("Invalid KPI report details");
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

    await downloadFile(
      "/kpi/export",
      {
        method: "POST",
        headers: {
          Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
        body: JSON.stringify(payload),
        signal,
      },
      "bao-cao-kpi.xlsx",
    );

    return result.items.length;
  },
};
