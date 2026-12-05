import { STATS_NUMBER_FORMATTER } from "../constants";

export { formatScore, getInitials, normalizeVietnamese } from "@/lib/format/formatters";
import { normalizeVietnamese } from "@/lib/format/formatters";

export function formatStatNumber(value: number): string {
  return STATS_NUMBER_FORMATTER.format(Number.isFinite(value) ? value : 0);
}

export function formatPercent(value: number, digits = 1): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  return `${Number(value.toFixed(digits))}%`;
}

export function formatScoreFixed(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(2);
}

export function formatAxisTick(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

export function formatDeltaScore(score: number, topScore: number): string {
  const diff = topScore - score;
  if (!Number.isFinite(diff) || Math.abs(diff) < 0.005) return "Đỉnh";
  return `−${diff.toFixed(2)}`;
}

export function normalizeSearchText(value: string): string {
  return normalizeVietnamese(value);
}

export function shortenStatusAxisLabel(label: string): string {
  const norm = label.normalize("NFC").trim().toLocaleLowerCase("vi");
  if (norm.includes("quản lý trực tiếp đang duyệt") && norm.includes("hr đang duyệt")) {
    return "QLTT & HR duyệt";
  }
  if (norm.includes("quản lý trực tiếp đang duyệt")) return "QLTT đang duyệt";
  if (norm.includes("quản lý cấp cao đang duyệt")) return "QLCC đang duyệt";
  if (norm.includes("quản lý đang duyệt")) return "QL đang duyệt";
  if (norm.includes("đã đánh giá xong")) return "Đánh giá xong";
  if (norm.includes("hr đang rà soát hợp đồng")) return "HR rà soát HĐ";
  return label.trim();
}

export function splitSvgAxisLines(text: string, maxCharsPerLine = 14): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= maxCharsPerLine) return [cleaned];
  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === 1) break;
    }
  }
  if (lines.length === 0) return [`${cleaned.slice(0, maxCharsPerLine - 1)}…`];
  const consumedWords = lines[0].split(/\s+/).length;
  const remaining = words.slice(consumedWords).join(" ");
  if (!remaining) return lines;
  const second =
    remaining.length > maxCharsPerLine
      ? `${remaining.slice(0, maxCharsPerLine - 1)}…`
      : remaining;
  return [lines[0], second];
}
