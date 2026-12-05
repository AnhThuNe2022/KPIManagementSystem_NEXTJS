import type { ScoreTierDefinition, StatusTone } from "./types";

export const STATS_NUMBER_FORMATTER = new Intl.NumberFormat("vi-VN");

export const STATUS_TONE_META: Record<StatusTone, { label: string; shortLabel: string }> = {
  done: { label: "Đã duyệt / Xong", shortLabel: "Đã duyệt" },
  reviewing: { label: "Đang duyệt", shortLabel: "Đang duyệt" },
  draft: { label: "Nháp", shortLabel: "Nháp" },
  rejected: { label: "Bị từ chối", shortLabel: "Từ chối" },
};

export const CORE_SCORE_TIERS: ScoreTierDefinition[] = [
  { rank: "0.3", label: "0.3", shortLabel: "Chưa đạt", description: "Chưa đạt", tone: "low" },
  { rank: "0.8", label: "0.8", shortLabel: "Đạt", description: "Đạt yêu cầu", tone: "average" },
  { rank: "0.9", label: "0.9", shortLabel: "Khá", description: "Khá / Tốt", tone: "good" },
  { rank: "1.0", label: "1.0", shortLabel: "Xuất sắc", description: "Xuất sắc", tone: "excellent" },
];

export const CHART_COMPANY_COLORS = [
  "var(--chart-series-0)",
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
  "var(--chart-series-5)",
  "var(--chart-series-6)",
  "var(--chart-series-7)",
] as const;

export const OTHERS_SERIES_COLOR = "var(--chart-series-others)";

export const STATUS_TONE_COLOR: Record<StatusTone, string> = {
  done: "var(--ribbon-green-dot)",
  reviewing: "var(--ribbon-blue-dot)",
  draft: "var(--ribbon-neutral-dot)",
  rejected: "var(--ribbon-red-dot)",
};

export const SCORE_BREAKDOWN_COLOR: Record<string, string> = {
  "1.0": "var(--ribbon-green-dot)",
  "0.9": "var(--ribbon-blue-dot)",
  "0.8": "var(--ribbon-orange-dot)",
  "0.3": "var(--ribbon-red-dot)",
  unranked: "var(--chart-series-others)",
};

export const CODE_STOP_WORDS = new Set([
  "công",
  "ty",
  "cp",
  "tnhh",
  "mtv",
  "tập",
  "đoàn",
  "cổ",
  "phần",
]);

export const FIXED_SCORE_ORDER = ["1.0", "0.9", "0.8", "0.3", "unranked"] as const;
