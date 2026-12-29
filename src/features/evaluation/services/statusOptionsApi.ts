import { request } from "@/lib/http/request";
import { unwrapApiData, type ApiResponse } from "@/server/api/types";

export enum StatusOptionMode {
  Filter = 0,
  All = 1,
  Compile = 2,
  CompileHistory = 3,
  ConditionAssignment = 4,
}

export interface StatusOptionItem {
  value: string;
  label: string;
  historyDisplayName?: string | null;
  roleDisplayName?: string | null;
  sortOrder?: number;
  color?: string | number | null;
}

export interface StatusOptionsResult {
  options: StatusOptionItem[];
  statusCanApprove: string[];
}

interface RawStatusOptionItem {
  value?: string | number | null;
  displayName?: unknown;
  historyDisplayName?: unknown;
  roleDisplayName?: unknown;
  sortOrder?: unknown;
  color?: unknown;
}

interface RawStatusOptionsPayload {
  statusOptions?: RawStatusOptionItem[];
  statusCanApprove?: unknown[];
}

function toTrimmedString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export const statusOptionsApi = {
  async getOptions(
    mode: StatusOptionMode,
    signal?: AbortSignal,
  ): Promise<StatusOptionsResult> {
    const raw = await request<
      RawStatusOptionsPayload | ApiResponse<RawStatusOptionsPayload>
    >(`/status/options?mode=${encodeURIComponent(String(mode))}`, { signal });
    const unwrapped = unwrapApiData(raw);
    const list = Array.isArray(unwrapped?.statusOptions) ? unwrapped.statusOptions : [];
    const options: StatusOptionItem[] = [];

    const sorted = [...list].sort(
      (a, b) => Number(a?.sortOrder ?? 0) - Number(b?.sortOrder ?? 0),
    );
    for (const item of sorted) {
      if (!item || typeof item !== "object") continue;
      const value =
        typeof item.value === "string"
          ? item.value.trim()
          : typeof item.value === "number"
            ? String(item.value)
            : "";
      if (!value) continue;
      const color =
        typeof item.color === "string"
          ? item.color.trim() || null
          : typeof item.color === "number"
            ? item.color
            : null;
      options.push({
        value,
        label: toTrimmedString(item.displayName) || value,
        historyDisplayName: toTrimmedString(item.historyDisplayName),
        roleDisplayName: toTrimmedString(item.roleDisplayName),
        sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : undefined,
        color,
      });
    }

    const statusCanApprove = Array.isArray(unwrapped?.statusCanApprove)
      ? unwrapped.statusCanApprove
          .map((item) => toTrimmedString(item))
          .filter((item): item is string => Boolean(item))
      : [];

    return { options, statusCanApprove };
  },
};
