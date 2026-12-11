import { formatDateTime } from "@/lib/format/formatters";
import {
  JOB_STATUS_OPTIONS,
  JOB_TYPE_OPTIONS,
  type EmailJobPayload,
  type JobBadgeTone,
} from "./types";

export function jobStatusInfo(status: number): {
  label: string;
  badgeVariant: JobBadgeTone;
} {
  const found = JOB_STATUS_OPTIONS.find((item) => Number(item.id) === status);
  if (found) return { label: found.name, badgeVariant: found.badgeVariant };
  return { label: `Trạng thái #${status}`, badgeVariant: "neutral" };
}

export function attemptStatusInfo(status: number): {
  label: string;
  badgeVariant: JobBadgeTone;
} {
  if (status === 1) return { label: "Thành công", badgeVariant: "green" };
  if (status === 2) return { label: "Thất bại", badgeVariant: "red" };
  if (status === 0) return { label: "Đang chạy", badgeVariant: "blue" };
  return { label: `Trạng thái #${status}`, badgeVariant: "neutral" };
}

export function jobTypeLabel(jobType: string): string {
  return JOB_TYPE_OPTIONS.find((item) => item.id === jobType)?.name ?? jobType;
}

// Backend SQL timestamps are stored in UTC without a trailing "Z" suffix.
export function parseUtcDate(value?: string | null): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = /[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed) ? trimmed : `${trimmed}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatJobDateTime(value?: string | null): string {
  const date = parseUtcDate(value);
  if (!date || date.getFullYear() <= 1) return "—";
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${formatDateTime(date)}:${seconds}`;
}

export function formatAttemptDuration(
  startedAt?: string | null,
  finishedAt?: string | null,
): string {
  const start = parseUtcDate(startedAt);
  const end = parseUtcDate(finishedAt);
  if (!start || !end) return "—";
  const ms = Math.max(0, end.getTime() - start.getTime());
  if (ms < 1000) return `${ms} ms`;
  if (ms < 59_950) return `${(ms / 1000).toFixed(1).replace(".", ",")} giây`;
  const totalSecs = Math.round(ms / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}p ${secs}s`;
}

export function prepareEmailPreviewHtml(rawHtml: string): string {
  // Strip executable/redirect tags, inline event handlers, dangerous URLs, and inline MIME cid: images.
  const cleaned = rawHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<(?:iframe|object|embed)\b[^<]*(?:(?!<\/(?:iframe|object|embed)>)<[^<]*)*<\/(?:iframe|object|embed)>/gi, "")
    .replace(/<(?:iframe|object|embed|base)\b[^>]*\/?>/gi, "")
    .replace(/<meta\b[^>]*\bhttp-equiv\s*=\s*["']?refresh["']?[^>]*\/?>/gi, "")
    .replace(/<\/?form\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\b(href|src|action)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:[^"']*\2/gi, '$1=$2#$2')
    .replace(/<img\b[^>]*\bsrc\s*=\s*["']cid:[^"']*["'][^>]*\/?>/gi, "");

  const responsiveHead = [
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https: http: data:; style-src \'unsafe-inline\';" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<style>",
    "*{box-sizing:border-box !important;}",
    "html,body{margin:0 !important;padding:6px !important;height:auto !important;min-height:0 !important;max-width:100% !important;background:transparent !important;overflow-x:hidden !important;overflow-y:auto !important;}",
    "body{zoom:0.78;}",
    "img[src^='cid:']{display:none !important;}",
    "img{max-width:100% !important;height:auto !important;}",
    "table,td{max-width:100% !important;height:auto !important;min-height:0 !important;}",
    "table[width]{width:100% !important;max-width:100% !important;}",
    "td{word-break:break-word !important;overflow-wrap:anywhere !important;}",
    "h1,h2,h3,p{margin-top:0 !important;margin-bottom:8px !important;}",
    "td[style*='padding:36px'],td[style*='padding: 36px'],td[style*='padding:32px'],td[style*='padding: 32px']{padding:14px 18px !important;}",
    "td[style*='padding:28px'],td[style*='padding: 28px'],td[style*='padding:24px'],td[style*='padding: 24px']{padding:12px 16px !important;}",
    "td[style*='padding:20px 28px'],td[style*='padding: 20px 28px']{padding:12px 18px !important;}",
    "a[style*='padding:14px 32px'],a[style*='padding: 14px 32px']{padding:10px 22px !important;}",
    "@media (max-width: 640px){body{padding:4px !important;zoom:0.8;}}",
    "</style>",
  ].join("");

  return /<\/head>/i.test(cleaned)
    ? cleaned.replace(/<\/head>/i, `${responsiveHead}</head>`)
    : `${responsiveHead}${cleaned}`;
}

function pickString(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
  }
  return "";
}

export function parseJobPayload(raw?: string | null): {
  prettyJson: string;
  email: EmailJobPayload | null;
} {
  if (!raw?.trim()) return { prettyJson: "", email: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    const prettyJson = JSON.stringify(parsed, null, 2);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { prettyJson, email: null };
    }
    const record = parsed as Record<string, unknown>;
    const toEmail = pickString(record, "ToEmail", "toEmail");
    const subject = pickString(record, "Subject", "subject");
    const body = pickString(record, "Body", "body");
    return toEmail || subject || body
      ? { prettyJson, email: { toEmail, subject, body } }
      : { prettyJson, email: null };
  } catch {
    return { prettyJson: raw, email: null };
  }
}
