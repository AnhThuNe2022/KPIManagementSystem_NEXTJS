import type { ComponentProps } from "react";
import type { TagBadge } from "@/components/ds";

export type JobBadgeTone = NonNullable<ComponentProps<typeof TagBadge>["tone"]>;

export interface BackgroundJobStatistics {
  total: number;
  pending: number;
  processing: number;
  success: number;
  failed: number;
  cancelled: number;
  retryWaiting: number;
}

export interface BackgroundJobItem {
  id: number;
  jobType: string;
  jobName: string;
  status: number;
  retryCount: number;
  maxRetryCount: number;
  scheduledAt: string | null;
  nextRetryAt: string | null;
  lastError: string | null;
  createdAt: string | null;
  lockedUntil: string | null;
}

export interface BackgroundJobDetail extends BackgroundJobItem {
  payload: string | null;
}

export interface BackgroundJobAttempt {
  id: number;
  jobId: number;
  attemptNumber: number;
  status: number;
  startedAt: string | null;
  finishedAt: string | null;
  errorMessage: string | null;
}

export interface BackgroundJobFilter {
  page: number;
  pageSize: number;
  status?: string;
  jobType?: string;
  keyword?: string;
  fromDate?: string;
  toDate?: string;
}

export interface EmailJobPayload {
  toEmail: string;
  subject: string;
  body: string;
}

export const BackgroundJobStatus = {
  Pending: 0,
  Processing: 1,
  Success: 2,
  Failed: 3,
  Cancelled: 4,
  RetryWaiting: 5,
} as const;

export const JOB_STATUS_OPTIONS: ReadonlyArray<{
  id: string;
  name: string;
  badgeVariant: JobBadgeTone;
}> = [
  { id: String(BackgroundJobStatus.Pending), name: "Chờ xử lý", badgeVariant: "orange" },
  { id: String(BackgroundJobStatus.Processing), name: "Đang xử lý", badgeVariant: "blue" },
  { id: String(BackgroundJobStatus.Success), name: "Thành công", badgeVariant: "green" },
  { id: String(BackgroundJobStatus.Failed), name: "Thất bại", badgeVariant: "red" },
  { id: String(BackgroundJobStatus.Cancelled), name: "Đã hủy", badgeVariant: "neutral" },
  { id: String(BackgroundJobStatus.RetryWaiting), name: "Chờ thử lại", badgeVariant: "purple" },
];

export const JOB_TYPE_OPTIONS: ReadonlyArray<{ id: string; name: string }> = [
  { id: "SendEmail", name: "Gửi email" },
  { id: "SendNotification", name: "Gửi thông báo" },
  { id: "SyncData", name: "Đồng bộ dữ liệu" },
  { id: "GenerateReport", name: "Tạo báo cáo" },
];
