import type { TemplatePeriodOption, TemplatePeriodType } from "../types";

export const TEMPLATE_PERIOD_TYPE_LABEL: Record<string, string> = {
  None: "Không định kỳ",
  Month: "Theo tháng",
  Quarter: "Theo quý",
  HaftYear: "Theo 6 tháng",
  Year: "Theo năm",
  Unknown: "Khác",
};

const RAW_PERIOD_ENUM_NAMES = new Set([
  "none",
  "month",
  "quarter",
  "haftyear",
  "halfyear",
  "year",
  "unknown",
  "unknow",
]);

export function normalizeTemplatePeriodType(raw: unknown): TemplatePeriodType {
  const s = String(raw ?? "").trim();
  const lower = s.toLowerCase();
  if (lower === "0" || lower === "none") return "None";
  if (lower === "1" || lower === "month") return "Month";
  if (lower === "2" || lower === "year") return "Year";
  if (lower === "3" || lower === "quarter") return "Quarter";
  if (lower === "4" || lower === "haftyear" || lower === "halfyear") return "HaftYear";
  if (lower === "5" || lower === "unknown" || lower === "unknow") return "Unknown";
  return s || "Unknown";
}

export function halfYearLabel(val: string): string {
  const lower = val.trim().toLowerCase();
  if (lower === "1" || lower === "first" || lower === "h1") return "6 tháng đầu năm";
  if (lower === "2" || lower === "second" || lower === "h2") return "6 tháng cuối năm";
  return val ? `Kỳ 6 tháng (${val})` : "";
}

export function flattenTemplatePeriods(raw: unknown): TemplatePeriodOption[] {
  let root: unknown[] = [];
  if (Array.isArray(raw)) {
    root = raw;
  } else if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    const candidate = rec.data ?? rec.items ?? rec.evaluationTypes;
    if (Array.isArray(candidate)) root = candidate;
  }

  const options: TemplatePeriodOption[] = [];
  for (const typeItem of root) {
    if (!typeItem || typeof typeItem !== "object") continue;
    const tRec = typeItem as Record<string, unknown>;
    const evaluationTypeId = String(tRec.evaluationTypeId ?? tRec.EvaluationTypeId ?? "").trim();
    const evaluationTypeName = String(
      tRec.evaluationTypeName ?? tRec.EvaluationTypeName ?? "",
    ).trim();
    const periodTypes = tRec.periodTypes ?? tRec.PeriodTypes;
    if (!evaluationTypeId || !Array.isArray(periodTypes)) continue;

    for (const ptGroup of periodTypes) {
      if (!ptGroup || typeof ptGroup !== "object") continue;
      const gRec = ptGroup as Record<string, unknown>;
      const periodType = normalizeTemplatePeriodType(gRec.periodType ?? gRec.PeriodType);
      const rawPeriodTypeName = String(gRec.periodTypeName ?? gRec.PeriodTypeName ?? "").trim();
      const periodTypeName =
        (rawPeriodTypeName && !RAW_PERIOD_ENUM_NAMES.has(rawPeriodTypeName.toLowerCase())
          ? rawPeriodTypeName
          : "") ||
        TEMPLATE_PERIOD_TYPE_LABEL[periodType] ||
        periodType;
      const periods = gRec.periods ?? gRec.Periods;
      if (!Array.isArray(periods)) continue;

      for (const pItem of periods) {
        if (!pItem || typeof pItem !== "object") continue;
        const pRec = pItem as Record<string, unknown>;
        const templatePeriodId = String(
          pRec.templatePeriodId ?? pRec.TemplatePeriodId ?? "",
        ).trim();
        if (!templatePeriodId) continue;

        const dateStr = String(pRec.date ?? pRec.Date ?? "").trim();
        const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
        const year = dateMatch ? dateMatch[1] : "";
        const month = dateMatch ? String(Number(dateMatch[2])) : "";

        const rawQuarter = pRec.quarter ?? pRec.Quarter;
        const quarter =
          rawQuarter != null && String(rawQuarter).trim() !== "" ? String(rawQuarter).trim() : "";

        const rawHalf = pRec.typePeriodHaftYear ?? pRec.TypePeriodHaftYear;
        const halfYear =
          rawHalf != null && String(rawHalf).trim() !== "" ? String(rawHalf).trim() : "";

        options.push({
          templatePeriodId,
          evaluationTypeId,
          evaluationTypeName: evaluationTypeName || `Loại #${evaluationTypeId}`,
          periodType,
          periodTypeName,
          year,
          month,
          quarter,
          halfYear,
          status: "",
          name: `${evaluationTypeName} · ${periodTypeName}`,
        });
      }
    }
  }

  return options;
}

export function formatPeriodSubLabel(row: TemplatePeriodOption): string {
  switch (row.periodType) {
    case "Year":
      return row.year ? `Năm ${row.year}` : "Theo năm";
    case "Month":
      return row.month ? `Tháng ${row.month}` : "";
    case "Quarter":
      return row.quarter ? `Quý ${row.quarter}` : "";
    case "HaftYear":
      return row.halfYear ? halfYearLabel(row.halfYear) : "";
    default:
      return "Không định kỳ";
  }
}
