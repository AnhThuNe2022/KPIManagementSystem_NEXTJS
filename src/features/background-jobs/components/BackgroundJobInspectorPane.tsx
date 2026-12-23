"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ButtonGroup } from "@astryxdesign/core/ButtonGroup";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code,
  Cpu,
  FileSpreadsheet,
  History,
  Lock,
  Mail,
  RefreshCw,
  RotateCcw,
  Tag,
  Timer,
} from "lucide-react";
import {
  AppIconButton,
  InlineErrorBanner,
  StatusFilterTabs,
  TagBadge,
  useAppToast,
} from "@/components/ds";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { backgroundJobsApi } from "../services/backgroundJobsApi";
import {
  BackgroundJobStatus,
  type BackgroundJobAttempt,
  type BackgroundJobDetail,
  type BackgroundJobItem,
} from "../types";
import {
  attemptStatusInfo,
  formatAttemptDuration,
  formatJobDateTime,
  jobStatusInfo,
  jobTypeLabel,
  parseJobPayload,
  prepareEmailPreviewHtml,
} from "../utils";

type InspectorTab = "attempts" | "email" | "json";

export function JobTypeGlyph({ jobType }: { jobType: string }) {
  switch (jobType) {
    case "SendEmail":
      return <Mail className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "SendNotification":
      return <Bell className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "SyncData":
      return <RefreshCw className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    case "GenerateReport":
      return <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />;
    default:
      return <Tag className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />;
  }
}

export interface BackgroundJobInspectorPaneProps {
  job: BackgroundJobItem | null;
  currentIndex?: number;
  totalInList?: number;
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  embeddedInDialog?: boolean;
}

export function BackgroundJobInspectorPane({
  job,
  currentIndex = -1,
  totalInList = 0,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  embeddedInDialog = false,
}: BackgroundJobInspectorPaneProps) {
  const showToast = useAppToast();

  const [detail, setDetail] = useState<BackgroundJobDetail | null>(null);
  const [attempts, setAttempts] = useState<BackgroundJobAttempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [revision, setRevision] = useState(0);
  const [activeTab, setActiveTab] = useState<InspectorTab>("attempts");

  useEffect(() => {
    if (!job) {
      setDetail(null);
      setAttempts([]);
      setError(null);
      setLoading(false);
      return;
    }

    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setIsUnauthorized(false);
    setDetail(null);
    setAttempts([]);

    const isErrorFocus =
      job.status === BackgroundJobStatus.Failed ||
      job.status === BackgroundJobStatus.RetryWaiting ||
      Boolean(job.lastError);
    setActiveTab(
      isErrorFocus
        ? "attempts"
        : job.jobType === "SendEmail"
          ? "email"
          : "attempts",
    );

    Promise.all([
      backgroundJobsApi.getDetail(job.id, ctrl.signal),
      backgroundJobsApi.getAttempts(job.id, ctrl.signal),
    ])
      .then(([nextDetail, nextAttempts]) => {
        if (ctrl.signal.aborted) return;
        setDetail(nextDetail);
        setAttempts(nextAttempts);

        const parsed = parseJobPayload(nextDetail?.payload);
        const hasEmail = Boolean(
          parsed.email?.body || parsed.email?.toEmail || parsed.email?.subject,
        );
        if (isErrorFocus) {
          setActiveTab("attempts");
        } else if (hasEmail) {
          setActiveTab("email");
        } else if (nextAttempts.length > 0) {
          setActiveTab("attempts");
        } else {
          setActiveTab("json");
        }
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setIsUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(
          getErrorMessage(cause, "Không tải được chi tiết Background Job. Vui lòng thử lại."),
        );
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });

    return () => ctrl.abort();
  }, [job, revision]);

  const current = detail ?? job;
  const parsedPayload = useMemo(() => parseJobPayload(detail?.payload), [detail?.payload]);
  const emailPreviewDoc = useMemo(
    () => (parsedPayload.email?.body ? prepareEmailPreviewHtml(parsedPayload.email.body) : ""),
    [parsedPayload.email?.body],
  );
  const hasEmailPreview = Boolean(
    parsedPayload.email?.body || parsedPayload.email?.toEmail || parsedPayload.email?.subject,
  );

  const orderedAttempts = useMemo(
    () => [...attempts].sort((a, b) => b.attemptNumber - a.attemptNumber),
    [attempts],
  );

  const effectiveTab: InspectorTab =
    activeTab === "email" && !hasEmailPreview && !loading ? "json" : activeTab;

  if (!current) {
    return (
      <div className="flex h-full min-h-[360px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-border bg-card p-8 text-center shadow-[0_8px_24px_-20px_var(--shell-shadow-strong),0_1px_4px_-2px_var(--shell-shadow-soft)]">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-secondary">
          <Cpu className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-primary">Chọn một tác vụ để kiểm tra</p>
        <p className="max-w-xs text-xs leading-relaxed text-secondary">
          Chọn bất kỳ job nào trong luồng bên trái để xem nguyên nhân lỗi, dòng thời gian thực thi hoặc nội dung email đã gửi.
        </p>
      </div>
    );
  }

  const statusInfo = jobStatusInfo(current.status);
  const tabItems = [
    {
      value: "attempts",
      label: loading ? "Lịch sử chạy" : `Lịch sử chạy (${attempts.length})`,
      icon: <History className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    ...(hasEmailPreview || (loading && current.jobType === "SendEmail")
      ? [
          {
            value: "email",
            label: "Xem Email",
            icon: <Mail className="h-3.5 w-3.5" aria-hidden="true" />,
          },
        ]
      : []),
    {
      value: "json",
      label: "Payload JSON",
      icon: <Code className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <section
      aria-label={`Trình kiểm tra Job #${current.id}`}
      className={
        embeddedInDialog
          ? "flex min-w-0 flex-col gap-3.5"
          : "flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_24px_-20px_var(--shell-shadow-strong),0_1px_4px_-2px_var(--shell-shadow-soft)] @[960px]/jobs:h-[min(calc(100dvh-258px),720px)] @[960px]/jobs:min-h-[450px]"
      }
    >
      {/* Inspector Header (hidden when embedded in DetailDialog which already renders header) */}
      {!embeddedInDialog ? (
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-2.5 border-b border-border bg-muted/25 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums text-accent">
                #{current.id}
              </span>
              <TagBadge tone={statusInfo.badgeVariant} label={statusInfo.label} />
              <span className="inline-flex items-center gap-1 text-xs font-medium text-secondary">
                <JobTypeGlyph jobType={current.jobType} />
                <span>{jobTypeLabel(current.jobType)}</span>
              </span>
            </div>
            <h2 className="mt-1.5 break-words text-sm font-bold leading-snug text-primary">
              {current.jobName || "—"}
            </h2>
          </div>

          {totalInList > 1 && onPrev && onNext ? (
            <div className="flex shrink-0 items-center gap-2">
              {currentIndex >= 0 ? (
                <span className="text-xs font-medium tabular-nums text-secondary">
                  {currentIndex + 1} / {totalInList}
                </span>
              ) : null}
              <ButtonGroup label="Điều hướng tác vụ" size="sm">
                <AppIconButton
                  label="Job trước (K)"
                  variant="secondary"
                  size="sm"
                  icon={<ChevronLeft className="h-4 w-4" />}
                  isDisabled={!hasPrev}
                  onClick={onPrev}
                />
                <AppIconButton
                  label="Job tiếp theo (J)"
                  variant="secondary"
                  size="sm"
                  icon={<ChevronRight className="h-4 w-4" />}
                  isDisabled={!hasNext}
                  onClick={onNext}
                />
              </ButtonGroup>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Scrollable Inspector Body */}
      <div
        className={
          embeddedInDialog
            ? "flex min-w-0 flex-col gap-2.5"
            : "flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-4"
        }
      >
        {/* Compact 1-row Telemetry Metadata Strip */}
        <dl className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2 sm:grid-cols-4">
          <div className="min-w-0">
            <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Lịch chạy</span>
            </dt>
            <dd className="mt-0.5 truncate text-xs font-semibold tabular-nums text-primary">
              {formatJobDateTime(current.scheduledAt)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Ngày tạo</span>
            </dt>
            <dd className="mt-0.5 truncate text-xs font-semibold tabular-nums text-primary">
              {formatJobDateTime(current.createdAt)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
              <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Thử lại</span>
            </dt>
            <dd
              className={`mt-0.5 truncate text-xs font-semibold tabular-nums ${
                current.retryCount > 0 ? "text-warning" : "text-primary"
              }`}
              title={
                current.nextRetryAt
                  ? `Chạy lại tiếp: ${formatJobDateTime(current.nextRetryAt)}`
                  : undefined
              }
            >
              {current.retryCount} / {current.maxRetryCount}
              {current.nextRetryAt ? (
                <span className="ml-1 font-normal text-secondary">
                  · {formatJobDateTime(current.nextRetryAt)}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Khóa đến</span>
            </dt>
            <dd className="mt-0.5 truncate text-xs font-semibold tabular-nums text-primary">
              {formatJobDateTime(current.lockedUntil)}
            </dd>
          </div>
        </dl>

        {/* Priority Root-Cause Error Block (surfaces immediately above tabs when failed) */}
        {current.lastError ? (
          <div
            className="flex items-start gap-2.5 rounded-xl border border-red-ring bg-red-subtle px-3.5 py-2.5 text-red-vivid"
            role="alert"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wide opacity-80">
                Lỗi gần nhất
              </div>
              <pre className="mt-0.5 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
                {current.lastError}
              </pre>
            </div>
          </div>
        ) : null}

        {error ? (
          <InlineErrorBanner
            message={error}
            isUnauthorized={isUnauthorized}
            loginNextPath="/admin/background-jobs"
            onRetry={() => setRevision((v) => v + 1)}
          />
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusFilterTabs
                label="Nội dung kiểm tra tác vụ"
                size="sm"
                value={effectiveTab}
                onChange={(val) => {
                  if (val === "attempts" || val === "email" || val === "json") {
                    setActiveTab(val);
                  }
                }}
                items={tabItems}
              />

              {loading ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-secondary" role="status">
                  <Spinner size="sm" />
                  <span>Đang tải…</span>
                </span>
              ) : null}
            </div>

            {loading ? (
              <div
                className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/20 p-5 text-sm text-secondary"
                role="status"
              >
                <Spinner size="sm" />
                <span>Đang tải chi tiết và lịch sử thực thi…</span>
              </div>
            ) : effectiveTab === "attempts" ? (
              orderedAttempts.length === 0 ? (
                <div className="rounded-xl border border-border bg-muted/20 px-4 py-4">
                  <Text type="supporting">Chưa có lịch sử thực thi cho tác vụ này.</Text>
                </div>
              ) : (
                <ol
                  className="relative flex flex-col gap-3 pl-5 before:absolute before:top-2.5 before:bottom-2.5 before:left-1.5 before:w-0.5 before:rounded-full before:bg-border before:content-['']"
                  aria-label="Dòng thời gian thực thi"
                >
                  {orderedAttempts.map((attempt) => {
                    const info = attemptStatusInfo(attempt.status);
                    const duration = formatAttemptDuration(attempt.startedAt, attempt.finishedAt);
                    return (
                      <li
                        key={attempt.id}
                        className="relative rounded-[12px] border border-border bg-card px-[13px] py-[11px]"
                      >
                        <span
                          className="ds-ops-dot absolute top-[14px] -left-[19px] h-3 w-3 rounded-full border-2 border-[var(--color-background-surface)] shadow-[0_0_0_1px_var(--color-border)]"
                          data-tone={info.badgeVariant}
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold tabular-nums text-primary">
                              Lần #{attempt.attemptNumber}
                            </span>
                            <TagBadge tone={info.badgeVariant} label={info.label} />
                            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-secondary">
                              <Timer className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{duration}</span>
                            </span>
                          </div>
                          <span className="text-xs tabular-nums text-secondary">
                            {formatJobDateTime(attempt.startedAt)}
                            {attempt.finishedAt ? ` → ${formatJobDateTime(attempt.finishedAt)}` : ""}
                          </span>
                        </div>

                        {attempt.errorMessage ? (
                          <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-red-ring bg-red-subtle px-3 py-2 font-mono text-xs leading-relaxed text-red-vivid">
                            {attempt.errorMessage}
                          </pre>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )
            ) : effectiveTab === "email" && parsedPayload.email ? (
              <div className="flex min-w-0 flex-col gap-2">
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-secondary">Người nhận</span>
                    <strong className="break-all text-xs font-semibold text-primary">
                      {parsedPayload.email.toEmail || "—"}
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-secondary">Tiêu đề</span>
                    <strong className="break-words text-xs font-semibold text-primary">
                      {parsedPayload.email.subject || "—"}
                    </strong>
                  </div>
                </div>

                {emailPreviewDoc ? (
                  <div className="overflow-hidden rounded-xl border border-border bg-surface">
                    <iframe
                      className={
                        embeddedInDialog
                          ? "block h-[min(440px,54dvh)] w-full border-0"
                          : "block h-[min(460px,54dvh)] w-full border-0"
                      }
                      title={`Xem trước email của Job #${current.id}`}
                      srcDoc={emailPreviewDoc}
                      sandbox=""
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-border bg-muted/20 px-4 py-3">
                    <Text type="supporting">Email không có nội dung HTML.</Text>
                  </div>
                )}
              </div>
            ) : !detail?.payload ? (
              <div className="rounded-xl border border-border bg-muted/20 px-4 py-4">
                <Text type="supporting">Tác vụ này không có dữ liệu payload.</Text>
              </div>
            ) : (
              <CodeBlock
                code={parsedPayload.prettyJson}
                language="json"
                width="100%"
                maxHeight={embeddedInDialog ? 360 : 420}
                size="sm"
                isWrapped
                hasCopyButton
                onCopy={() => showToast("success", "Đã sao chép nội dung payload.")}
                onCopyError={() => showToast("error", "Không thể sao chép vào clipboard.")}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
