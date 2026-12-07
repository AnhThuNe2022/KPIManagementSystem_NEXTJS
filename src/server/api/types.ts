export interface ApiResponse<T> {
  success?: boolean;
  message?: string | null;
  data: T;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page?: number;
  pageSize?: number;
}

export type PagedApiPayload<T> =
  | Partial<PagedResult<T>>
  | ApiResponse<Partial<PagedResult<T>>>
  | null
  | undefined;

export function unwrapApiData<T>(payload: T | ApiResponse<T> | null | undefined): T | null {
  if (payload === null || payload === undefined) return null;
  if (typeof payload === "object" && "data" in payload && !Array.isArray(payload)) {
    return (payload as ApiResponse<T>).data;
  }
  return payload as T;
}

export function unwrapPagedResult<T>(
  payload: PagedApiPayload<T>,
  options?: { fallbackTotalToLength?: boolean },
): PagedResult<T> {
  const data = unwrapApiData(payload);
  const items = Array.isArray(data?.items) ? data.items : [];
  const fallbackTotal = options?.fallbackTotalToLength ? items.length : 0;
  return {
    items,
    total: Number(data?.total ?? fallbackTotal),
  };
}
