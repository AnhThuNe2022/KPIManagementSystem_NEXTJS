import { exportEvaluationsApi } from "@/features/evaluation/services/exportEvaluationsApi";
import { request } from "@/lib/http/request";
import { unwrapPagedResult, type PagedResult } from "@/server/api/types";
import type {
  ReviewCustomUser,
  SummaryDetail,
  SummaryDetailFilters,
  SummaryFilters,
  SummaryMode,
  SummaryNoteField,
  SummaryRow,
  SummaryScreenType,
} from "../types";

function normalizeSummaryDetail(row: SummaryDetail): SummaryDetail {
  const raw = row as SummaryDetail & { NoteVerticalManager?: string | null };
  const noteVerticalManager =
    typeof raw.noteVerticalManager === "string"
      ? raw.noteVerticalManager
      : typeof raw.NoteVerticalManager === "string"
        ? raw.NoteVerticalManager
        : null;
  return {
    ...row,
    noteVerticalManager,
  };
}

export interface SummaryListOptions {
  typeScreen?: SummaryScreenType;
  listPeriodTemplateIds?: string[];
}

export const summaryApi = {
  async list(
    mode: SummaryMode,
    page: number,
    pageSize: number,
    filters: SummaryFilters,
    signal?: AbortSignal,
    options?: SummaryListOptions,
  ): Promise<PagedResult<SummaryRow>> {
    const typeScreen: SummaryScreenType = options?.typeScreen ?? "Summary";
    const requestFilters =
      typeScreen === "HistorySummary"
        ? {
            listperiodtemplateid: Array.from(
              new Set((options?.listPeriodTemplateIds ?? []).filter(Boolean)),
            ).join(";"),
            typeScreenRole: mode,
            typeScreen: "HistorySummary",
            companyids: filters.companyIds.join(";"),
          }
        : {
            typeScreen: "Summary",
            typeScreenRole: mode,
            companyids: filters.companyIds.join(";"),
            jobpositionid: filters.jobPositionId,
            kpievaluationtypeid: filters.typeId || null,
            periodid: filters.periodId || null,
          };

    const res = await request<PagedResult<SummaryRow>>("/summary/compile", {
      method: "POST",
      body: JSON.stringify({
        Page: page,
        PageSize: pageSize,
        Filters: requestFilters,
      }),
      signal,
    });
    return unwrapPagedResult(res);
  },

  async getDetails(
    mode: SummaryMode,
    periodId: number,
    page: number,
    pageSize: number,
    filters: SummaryDetailFilters,
    signal?: AbortSignal,
    typeScreen: SummaryScreenType = "Summary",
  ): Promise<PagedResult<SummaryDetail>> {
    const res = await request<PagedResult<SummaryDetail>>("/summary/detail", {
      method: "POST",
      body: JSON.stringify({
        Page: page,
        PageSize: pageSize,
        Filters: {
          periodId: String(periodId),
          status: filters.status,
          typeScreenRole: mode,
          typeScreen,
          keyword: filters.keyword.trim(),
          departmentId: filters.departmentId === "-1" ? "" : filters.departmentId,
          companyid:
            filters.companyId === "-1" || filters.companyId === "0" ? "" : filters.companyId,
        },
      }),
      signal,
    });
    const paged = unwrapPagedResult(res);
    return {
      ...paged,
      items: paged.items.map(normalizeSummaryDetail),
    };
  },

  async collectAllDetailsForExport(
    mode: SummaryMode,
    periodIds: number[],
    companyIds: string[],
    pageSize: number,
    signal?: AbortSignal,
    extraFilters?: {
      jobPositionId?: string;
      typeId?: string;
      typeScreen?: SummaryScreenType;
      listPeriodTemplateIds?: string[];
    },
  ): Promise<PagedResult<SummaryDetail>> {
    const typeScreen: SummaryScreenType = extraFilters?.typeScreen ?? "Summary";
    const normalizedCompanyIds = Array.from(new Set(companyIds.filter(Boolean))).join(";");

    if (typeScreen === "HistorySummary") {
      const effectivePeriodIds =
        extraFilters?.listPeriodTemplateIds !== undefined
          ? Array.from(new Set(extraFilters.listPeriodTemplateIds.filter(Boolean)))
          : Array.from(new Set(periodIds.map(String)));
      const result = await request<PagedResult<SummaryDetail>>("/summary/detail", {
        method: "POST",
        body: JSON.stringify({
          Page: 1,
          PageSize: 0,
          Filters: {
            listperiodtemplateid: effectivePeriodIds.join(";"),
            typeScreenRole: mode,
            typeScreen: "HistorySummary",
            companyids: normalizedCompanyIds,
          },
        }),
        signal,
      });
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const pageData = unwrapPagedResult(result);
      const items = new Map<number, SummaryDetail>();
      for (const row of pageData.items) {
        items.set(row.evalId, row);
      }
      return {
        items: Array.from(items.values()),
        total: pageData.total || items.size,
      };
    }

    const safePageSize = Math.min(Math.max(pageSize, 100), 500);
    const body = {
      PageSize: safePageSize,
      Filters: {
        listperiodtemplateid: Array.from(new Set(periodIds)).join(";"),
        companyids: normalizedCompanyIds,
        jobpositionid: extraFilters?.jobPositionId ?? "",
        kpievaluationtypeid: extraFilters?.typeId || null,
        typeScreenRole: mode,
        typeScreen: "Summary",
      },
    };
    const items = new Map<number, SummaryDetail>();
    let total = 0;

    for (let page = 1; page === 1 || items.size < total; page += 1) {
      const result = await request<PagedResult<SummaryDetail>>("/summary/detail", {
        method: "POST",
        body: JSON.stringify({ Page: page, ...body }),
        signal,
      });
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const pageData = unwrapPagedResult(result);
      if (page === 1) total = pageData.total;
      const before = items.size;
      for (const row of pageData.items) {
        items.set(row.evalId, row);
      }
      if (
        pageData.total !== total ||
        items.size > total ||
        (items.size < total && items.size === before)
      ) {
        throw new Error("Chưa lấy đủ hồ sơ tổng hợp. Vui lòng làm mới và xuất lại.");
      }
    }

    return { items: Array.from(items.values()), total };
  },

  async updateNote(
    row: SummaryDetail,
    value: string,
    field: SummaryNoteField = "note",
  ): Promise<void> {
    if (field === "noteVerticalManager") {
      const { noteVerticalManager: _removed, ...rest } = row;
      void _removed;
      await request(`/evaluation/${row.evalId}`, {
        method: "PATCH",
        body: JSON.stringify({ ...rest, NoteVerticalManager: value }),
      });
      return;
    }
    await request(`/evaluation/${row.evalId}`, {
      method: "PATCH",
      body: JSON.stringify({ ...row, note: value }),
    });
  },

  async approve(ids: number[], managers: ReviewCustomUser[]): Promise<void> {
    await request("/evaluation/review-action-many", {
      method: "POST",
      body: JSON.stringify({
        Ids: ids,
        ReviewRequest: { Action: 1, ListUserCustom: managers },
      }),
    });
  },

  async reject(id: number, level: number, comment: string): Promise<void> {
    await request(`/evaluation/review-action/${id}`, {
      method: "POST",
      body: JSON.stringify({ Comment: comment, Action: 2, Level: level }),
    });
  },

  exportSummaryExcel(items: SummaryDetail[], signal?: AbortSignal): Promise<string> {
    return exportEvaluationsApi.downloadSummaryExcel(items, signal);
  },

  exportDetailedZip(ids: number[], signal?: AbortSignal): Promise<string> {
    return exportEvaluationsApi.downloadDetailedZip(ids, signal);
  },
};
