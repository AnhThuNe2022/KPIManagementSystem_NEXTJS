import type { SelectOption } from "@/components/ds";
import type { B2MonthExtraData, B2MonthScore, B2SalaryEvaluationRow } from "../types";

const intFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const B2_MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export const B2_MONTH_OPTIONS: SelectOption[] = B2_MONTH_NUMBERS.map((m) => ({
  value: String(m),
  label: `Tháng ${m}`,
}));

export function buildB2YearOptions(referenceYear = new Date().getFullYear()): SelectOption[] {
  const start = Math.min(2024, referenceYear - 2);
  const end = Math.max(referenceYear + 1, 2027);
  const options: SelectOption[] = [];
  for (let year = end; year >= start; year -= 1) {
    options.push({ value: String(year), label: `Năm ${year}` });
  }
  return options;
}

export function getMonthEntry(row: B2SalaryEvaluationRow, month: number): B2MonthScore {
  const found = row.months.find((m) => m.month === month);
  if (found) return found;
  return {
    month,
    periodId: null,
    templatePeriodId: null,
    evaluationId: null,
    totalScore: null,
    note: "",
    extraData: {},
  };
}

export function hasAnyMonthScore(row: B2SalaryEvaluationRow): boolean {
  return row.months.some((m) => m.totalScore !== null && m.totalScore !== undefined);
}

export function countScoredMonths(row: B2SalaryEvaluationRow): number {
  return row.months.reduce(
    (acc, m) => (m.totalScore !== null && m.totalScore !== undefined ? acc + 1 : acc),
    0,
  );
}

export function readNumericExtra(
  extra: B2MonthExtraData | null | undefined,
  key: keyof B2MonthExtraData,
): number | null {
  if (!extra) return null;
  const raw = extra[key];
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatVnd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${intFormat.format(Math.round(value))} đ`;
}

export function formatCoefficient(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(num)) return String(value);
  return num.toFixed(2);
}

export function formatWorkingDays(extra: B2MonthExtraData | null | undefined): string {
  const bonus = readNumericExtra(extra, "bonus_working_days");
  const standard = readNumericExtra(extra, "standard_working_days");
  if (bonus === null && standard === null) return "—";
  const left = bonus === null ? "—" : decimalFormat.format(bonus);
  const right = standard === null ? "—" : decimalFormat.format(standard);
  return `${left} / ${right}`;
}

export function formatP2Score(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return "—";
  return decimalFormat.format(score);
}

export type ScoreTone = "green" | "blue" | "orange" | "red" | "neutral";

export function resolveP2ScoreTone(score: number | null | undefined): ScoreTone {
  if (score === null || score === undefined || !Number.isFinite(score)) return "neutral";
  if (score >= 90) return "green";
  if (score >= 80) return "blue";
  if (score >= 70) return "orange";
  return "red";
}

export function getScorePillClass(score: number | null | undefined): string {
  const tone = resolveP2ScoreTone(score);
  switch (tone) {
    case "green":
      return "border-green-ring bg-green-subtle text-green-vivid";
    case "blue":
      return "border-blue-ring bg-blue-subtle text-blue-vivid";
    case "orange":
      return "border-orange-ring bg-orange-subtle text-orange-vivid";
    case "red":
      return "border-red-ring bg-red-subtle text-red-vivid";
    default:
      return "border-border bg-muted text-secondary";
  }
}

export function normalizeCoefficientKey(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const cleaned = String(value).trim().replace(",", ".");
  if (!cleaned) return "";
  const num = Number(cleaned);
  return Number.isFinite(num) ? num.toFixed(2) : "";
}

export function computeRowAverageScore(row: B2SalaryEvaluationRow): number | null {
  const scores = row.months
    .map((m) => m.totalScore)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  if (scores.length === 0) return null;
  const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
  return Math.round(avg * 100) / 100;
}
