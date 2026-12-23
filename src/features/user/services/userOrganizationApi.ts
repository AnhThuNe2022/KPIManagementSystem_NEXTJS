import { request } from "@/lib/http/request";
import { unwrapPagedResult, type PagedResult } from "@/server/api/types";
import type { AvailableManager, UserOrganizationDto } from "../types";

export type UserOrganizationUpsertItem = Omit<
  UserOrganizationDto,
  | "id"
  | "managerID"
  | "managerName"
  | "managerJobTitle"
  | "managerDepartmentName"
  | "managerCompanyName"
  | "managerOrganizationId"
> & {
  id?: number | null;
  managerID?: string | null;
  managerName?: string | null;
  managerJobTitle?: string | null;
  managerDepartmentName?: string | null;
  managerCompanyName?: string | null;
  managerOrganizationId?: number | null;
};

export const userOrganizationApi = {
  async getPaged(userId: string, signal?: AbortSignal): Promise<PagedResult<UserOrganizationDto>> {
    const data = await request<PagedResult<UserOrganizationDto>>("/userorganizations/get-page", {
      method: "POST",
      body: JSON.stringify({
        Filters: { userid: userId },
        Page: 1,
        Take: 1000,
      }),
      signal,
    });
    return unwrapPagedResult(data);
  },

  async searchAvailableDirectors(
    keyword: string,
    signal?: AbortSignal,
  ): Promise<AvailableManager[]> {
    const data = await request<PagedResult<Record<string, unknown>>>(
      "/userorganizations/get-page-search",
      {
        method: "POST",
        body: JSON.stringify({
          Page: 1,
          Take: 5,
          Filters: {
            availabledirector: "1",
            keyword: keyword.trim(),
          },
        }),
        signal,
      },
    );
    const { items } = unwrapPagedResult<Record<string, unknown>>(data, {
      fallbackTotalToLength: true,
    });
    return items.map((raw) => {
      const rawId = raw.id ?? raw.userOrganizationId;
      const id = typeof rawId === "number" || typeof rawId === "string" ? rawId : "";
      const userId = typeof raw.userId === "string" ? raw.userId.trim() : "";
      const fullName =
        (typeof raw.fullName === "string" && raw.fullName.trim()) ||
        (typeof raw.userName === "string" && raw.userName.trim()) ||
        (typeof raw.systemCode === "string" && raw.systemCode.trim()) ||
        userId;
      return {
        id,
        userId,
        userName: fullName,
        systemCode: typeof raw.systemCode === "string" ? raw.systemCode : null,
        employeeCode: typeof raw.employeeCode === "string" ? raw.employeeCode : null,
        jobTitle: typeof raw.jobTitle === "string" ? raw.jobTitle : null,
        jobPositionName: typeof raw.jobPositionName === "string" ? raw.jobPositionName : null,
        companyId: typeof raw.companyId === "number" ? raw.companyId : null,
        departmentId: typeof raw.departmentId === "number" ? raw.departmentId : null,
        departmentName: typeof raw.departmentName === "string" ? raw.departmentName : null,
        companyName: typeof raw.companyName === "string" ? raw.companyName : null,
      };
    });
  },

  async searchManagers(
    userId: string,
    keyword: string,
    signal?: AbortSignal,
  ): Promise<UserOrganizationDto[]> {
    const data = await request<PagedResult<UserOrganizationDto>>("/userorganizations/get-page", {
      method: "POST",
      body: JSON.stringify({
        Page: 1,
        Take: 20,
        Filters: { AvailableManager: userId, Keyword: keyword.trim() },
      }),
      signal,
    });
    const { items } = unwrapPagedResult(data);
    const seen = new Set<string>();
    const deduped: UserOrganizationDto[] = [];
    for (const item of items) {
      const key = item.id != null ? String(item.id) : item.userId;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
    }
    return deduped;
  },

  async upsert(
    userId: string,
    assignments: Array<UserOrganizationDto | UserOrganizationUpsertItem>,
  ): Promise<{ success?: boolean; message?: string }> {
    const sanitized = assignments.map((item) => {
      const copy = { ...item };
      delete copy._localKey;
      return copy;
    });
    return request<{ success?: boolean; message?: string }>(
      `/userorganizations/upsert?userId=${encodeURIComponent(userId)}`,
      {
        method: "POST",
        body: JSON.stringify(sanitized),
      },
    );
  },
};
