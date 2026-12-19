import { COMPANY_LOGO_MAP } from "@/design-system/registries";
import { CODE_STOP_WORDS } from "../constants";
import type {
  ResolvedCompanyMeta,
  StatisticalCompanyDto,
  StatisticalEvaluationTypeDto,
  StatisticalPeriodDto,
} from "../types";

export function deriveFallbackCode(name: string, companyId: number): string {
  const parenMatch = /\(([^)]+)\)/.exec(name);
  if (parenMatch?.[1]) {
    const tokens = parenMatch[1]
      .split(/[/,-]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const last = tokens[tokens.length - 1];
    if (last && last.length <= 8) return last.toUpperCase();
  }
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && !CODE_STOP_WORDS.has(w.toLocaleLowerCase("vi")));
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 4).toUpperCase();
  }
  return Number.isFinite(companyId) ? `CT${companyId}` : "CT";
}

export function buildCompanyMap(
  companies: StatisticalCompanyDto[],
): Map<number, StatisticalCompanyDto> {
  const map = new Map<number, StatisticalCompanyDto>();
  for (const company of companies) {
    if (Number.isFinite(company.id)) {
      map.set(company.id, company);
    }
  }
  return map;
}

/**
 * Extracts distinct companies that actually have data in the selected period's
 * status / score-rank chart datasets, sorted alphabetically (Vietnamese).
 */
export function deriveCompaniesFromStatsRows(
  statusRows: ReadonlyArray<{ companyId: number; companyName?: string | null; count?: number }>,
  scoreRows: ReadonlyArray<{ companyId: number; companyName?: string | null; count?: number }>,
  companyMap: Map<number, StatisticalCompanyDto>,
): StatisticalCompanyDto[] {
  const map = new Map<number, StatisticalCompanyDto>();
  const collect = (
    rows: ReadonlyArray<{ companyId: number; companyName?: string | null; count?: number }>,
  ) => {
    for (const row of rows) {
      if (!Number.isFinite(row.companyId) || row.companyId <= 0) continue;
      if (row.count !== undefined && (Number(row.count) || 0) <= 0) continue;
      if (map.has(row.companyId)) continue;
      const known = companyMap.get(row.companyId);
      map.set(
        row.companyId,
        known ?? {
          id: row.companyId,
          companyName: row.companyName?.trim() || `Công ty #${row.companyId}`,
        },
      );
    }
  };
  collect(statusRows);
  collect(scoreRows);
  return Array.from(map.values()).sort((a, b) =>
    a.companyName.localeCompare(b.companyName, "vi"),
  );
}

export function resolveCompanyMeta(
  companyId: number,
  fallbackName: string | null | undefined,
  companyMap: Map<number, StatisticalCompanyDto>,
): ResolvedCompanyMeta {
  const dto = companyMap.get(companyId);
  const name =
    dto?.companyName?.trim() ||
    fallbackName?.trim() ||
    (Number.isFinite(companyId) ? `Công ty ${companyId}` : "Không xác định");
  const code =
    (dto?.shortName || dto?.companyCode || "").trim().toUpperCase() ||
    deriveFallbackCode(name, companyId);
  const logo = COMPANY_LOGO_MAP[code];
  return { id: companyId, name, code, logo };
}

export function pickDefaultTypeId(types: StatisticalEvaluationTypeDto[]): string {
  if (!types.length) return "";
  const preferred = types.find(
    (t) =>
      t.code?.trim().toUpperCase() === "BMT" ||
      t.id === 1 ||
      t.name.normalize("NFC").toLocaleLowerCase("vi").includes("đánh giá năng lực"),
  );
  return String((preferred ?? types[0]).id);
}

function parsePeriodTimestamp(raw: string | null | undefined, endOfDay: boolean): number | null {
  if (!raw?.trim()) return null;
  const trimmed = raw.trim();
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  if (endOfDay && /T00:00:00(\.0+)?$/.test(trimmed)) {
    return parsed + 86_399_999;
  }
  return parsed;
}

export function pickDefaultPeriodId(
  periods: StatisticalPeriodDto[],
  now = Date.now(),
): string {
  if (!periods.length) return "";
  const enriched = periods.map((p) => ({
    period: p,
    start: parsePeriodTimestamp(p.startDate, false),
    end: parsePeriodTimestamp(p.endDate, true),
  }));

  const compareDesc = (a: (typeof enriched)[number], b: (typeof enriched)[number]) => {
    const diff = (b.start ?? -Infinity) - (a.start ?? -Infinity);
    return diff !== 0 ? diff : b.period.id - a.period.id;
  };

  const activeNow = enriched
    .filter((item) => item.start != null && item.end != null && item.start <= now && now <= item.end)
    .sort(compareDesc);
  if (activeNow.length > 0) return String(activeNow[0].period.id);

  const started = enriched
    .filter((item) => item.start != null && item.start <= now)
    .sort(compareDesc);
  if (started.length > 0) return String(started[0].period.id);

  return String(periods[0].id);
}
