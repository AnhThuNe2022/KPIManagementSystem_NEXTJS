import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse, type PagedResult } from "@/server/api/types";
import type {
  BackgroundJobAttempt,
  BackgroundJobDetail,
  BackgroundJobFilter,
  BackgroundJobItem,
  BackgroundJobStatistics,
} from "../types";

export const backgroundJobsApi = {
  async getStatistics(signal?: AbortSignal): Promise<BackgroundJobStatistics> {
    const raw = await request<BackgroundJobStatistics | ApiResponse<BackgroundJobStatistics>>(
      "/backgroundjobs/statistics",
      { signal },
    );
    return unwrapApiData(raw) as BackgroundJobStatistics;
  },

  async getList(
    filter: BackgroundJobFilter,
    signal?: AbortSignal,
  ): Promise<PagedResult<BackgroundJobItem>> {
    const params = new URLSearchParams();
    params.set("Page", String(filter.page));
    params.set("PageSize", String(filter.pageSize));
    if (filter.status) params.set("Status", filter.status);
    if (filter.jobType) params.set("JobType", filter.jobType);
    if (filter.keyword?.trim()) params.set("Keyword", filter.keyword.trim());
    if (filter.fromDate) params.set("FromDate", filter.fromDate);
    if (filter.toDate) params.set("ToDate", filter.toDate);

    const raw = await request<
      PagedResult<BackgroundJobItem> | ApiResponse<PagedResult<BackgroundJobItem>>
    >(`/backgroundjobs?${params.toString()}`, { signal });
    const data = unwrapApiData(raw);
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      total: data?.total ?? 0,
    };
  },

  async getDetail(id: number, signal?: AbortSignal): Promise<BackgroundJobDetail> {
    const raw = await request<BackgroundJobDetail | ApiResponse<BackgroundJobDetail>>(
      `/backgroundjobs/${encodeURIComponent(String(id))}`,
      { signal },
    );
    return unwrapApiData(raw) as BackgroundJobDetail;
  },

  async getAttempts(jobId: number, signal?: AbortSignal): Promise<BackgroundJobAttempt[]> {
    const raw = await request<BackgroundJobAttempt[] | ApiResponse<BackgroundJobAttempt[]>>(
      `/backgroundjobs/${encodeURIComponent(String(jobId))}/attempts`,
      { signal },
    );
    const data = unwrapApiData(raw);
    return Array.isArray(data) ? data : [];
  },
};
