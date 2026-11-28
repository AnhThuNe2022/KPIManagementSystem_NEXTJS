"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  Clock,
  Code,
  History,
  Mail,
  RotateCcw,
  Timer,
} from "lucide-react";
import {
  AppButton,
  DataTable,
  DetailDialog,
  InlineErrorBanner,
  StatusFilterTabs,
  TagBadge,
  pixel,
  proportional,
  useAppToast,
  type TableColumn,
} from "@/components/ds";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { backgroundJobsApi } from "../services/backgroundJobsApi";
import type {
  BackgroundJobAttempt,
  BackgroundJobDetail,
  BackgroundJobItem,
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

export function BackgroundJobDetailDialog({
  job,
  onClose,
}: {
  job: BackgroundJobItem | null;
  onClose: () => void;
}) {
  const showToast = useAppToast();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const bodyObserverRef = useRef<ResizeObserver | null>(null);

  const [detail, setDetail] = useState<BackgroundJobDetail | null>(null);
  const [attempts, setAttempts] = useState<BackgroundJobAttempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [revision, setRevision] = useState(0);

  const [payloadOpen, setPayloadOpen] = useState(true);
  const [payloadMode, setPayloadMode] = useState<"preview" | "json">("preview");
  const [frameHeight, setFrameHeight] = useState(360);

  useEffect(() => {
    if (!job) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    setIsUnauthorized(false);
    setDetail(null);
    setAttempts([]);
    setPayloadOpen(true);
    setPayloadMode("preview");
    setFrameHeight(360);

    Promise.all([
      backgroundJobsApi.getDetail(job.id, ctrl.signal),
      backgroundJobsApi.getAttempts(job.id, ctrl.signal),
    ])
      .then(([nextDetail, nextAttempts]) => {
        if (ctrl.signal.aborted) return;
        setDetail(nextDetail);
        setAttempts(nextAttempts);
      })
      .catch((cause: unknown) => {
        if (isAbortError(cause) || ctrl.signal.aborted) return;
        setIsUnauthorized(cause instanceof ApiRequestError && cause.status === 401);
        setError(getErrorMessage(cause, "Không tải được chi tiết Background Job. Vui lòng thử lại."));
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
  const effectiveMode = hasEmailPreview ? payloadMode : "json";

  const cleanupBodyObserver = useCallback(() => {
    bodyObserverRef.current?.disconnect();
    bodyObserverRef.current = null;
  }, []);

  const syncAndObserveEmailFrame = useCallback(
    (iframe: HTMLIFrameElement | null) => {
      cleanupBodyObserver();
      if (!iframe) return;
      try {
        const body = iframe.contentDocument?.body;
        if (!body) return;
        const updateHeight = () => {
          const nextHeight = Math.ceil(body.getBoundingClientRect().height);
          if (nextHeight > 0) setFrameHeight(nextHeight);
        };
        updateHeight();
        const observer = new ResizeObserver(updateHeight);
        observer.observe(body);
        bodyObserverRef.current = observer;
      } catch {
        // Keep default height if iframe measurement is unavailable
      }
    },
    [cleanupBodyObserver],
  );

  useEffect(() => {
    if (effectiveMode !== "preview" || !emailPreviewDoc || !payloadOpen) {
      cleanupBodyObserver();
      return;
    }
    if (iframeRef.current?.contentDocument?.body) {
      syncAndObserveEmailFrame(iframeRef.current);
    }
    return cleanupBodyObserver;
  }, [cleanupBodyObserver, effectiveMode, emailPreviewDoc, payloadOpen, syncAndObserveEmailFrame]);

  const attemptColumns = useMemo<TableColumn<BackgroundJobAttempt>[]>(
    () => [
      {
        key: "attemptNumber",
        header: "Lần thử",
        headerIcon: <RotateCcw className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(110),
        renderCell: (row) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-primary">
            #{row.attemptNumber}
          </span>
        ),
      },
      {
        key: "status",
        header: "Trạng thái",
        headerIcon: <Activity className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(135),
        renderCell: (row) => {
          const info = attemptStatusInfo(row.status);
          return <TagBadge tone={info.badgeVariant} label={info.label} />;
        },
      },
      {
        key: "timeRange",
        header: "Thời gian chạy",
        headerIcon: <Clock className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(210),
        renderCell: (row) => (
          <div className="flex flex-col gap-0.5 text-xs tabular-nums">
            <span className="text-primary">Bắt đầu: {formatJobDateTime(row.startedAt)}</span>
            <span className="text-secondary">Kết thúc: {formatJobDateTime(row.finishedAt)}</span>
          </div>
        ),
      },
      {
        key: "duration",
        header: "Thời lượng",
        headerIcon: <Timer className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: pixel(130),
        renderCell: (row) => (
          <span className="text-xs font-medium tabular-nums text-primary">
            {formatAttemptDuration(row.startedAt, row.finishedAt)}
          </span>
        ),
      },
      {
        key: "errorMessage",
        header: "Chi tiết lỗi",
        headerIcon: <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />,
        width: proportional(1.4, { minWidth: 190 }),
        renderCell: (row) =>
          row.errorMessage ? (
            <span className="break-words text-xs font-medium text-error">{row.errorMessage}</span>
          ) : (
            <span className="text-xs text-secondary">—</span>
          ),
      },
    ],
    [],
  );

  const statusInfo = current ? jobStatusInfo(current.status) : null;

  return (
    <DetailDialog
      isOpen={Boolean(job)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={880}
      title={current ? `Background Job #${current.id}` : "Chi tiết Background Job"}
      subtitle={
        current ? `${current.jobName || "—"} · ${jobTypeLabel(current.jobType)}` : undefined
      }
      headerEndContent={
        statusInfo ? <TagBadge tone={statusInfo.badgeVariant} label={statusInfo.label} /> : undefined
      }
      footer={<AppButton label="Đóng" variant="primary" onClick={onClose} />}
    >
      {current ? (
        <div className="flex flex-col gap-5">
          {/* Job metadata grid */}
          <dl className="grid grid-cols-1 gap-3.5 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs font-medium text-secondary">Tên Job</dt>
              <dd className="mt-1 break-words text-sm font-semibold text-primary">
                {current.jobName || "—"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Loại Job</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold text-primary">
                <span>{jobTypeLabel(current.jobType)}</span>
                {jobTypeLabel(current.jobType) !== current.jobType ? (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-normal text-secondary">
                    {current.jobType}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Số lần thử</dt>
              <dd
                className={`mt-1 text-sm font-semibold tabular-nums ${
                  current.retryCount > 0 ? "text-warning" : "text-primary"
                }`}
              >
                {current.retryCount} / {current.maxRetryCount}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Thời gian chạy</dt>
              <dd className="mt-1 text-sm tabular-nums text-primary">
                {formatJobDateTime(current.scheduledAt)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Thời gian tạo</dt>
              <dd className="mt-1 text-sm tabular-nums text-primary">
                {formatJobDateTime(current.createdAt)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Lần chạy lại tiếp theo</dt>
              <dd className="mt-1 text-sm tabular-nums text-primary">
                {formatJobDateTime(current.nextRetryAt)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-secondary">Thời gian khóa đến</dt>
              <dd className="mt-1 text-sm tabular-nums text-primary">
                {formatJobDateTime(current.lockedUntil)}
              </dd>
            </div>
          </dl>

          {/* Last error section */}
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-primary">Lỗi gần nhất</h3>
            {current.lastError ? (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-red-ring bg-red-subtle p-3.5 text-red-vivid"
                role="alert"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
                  {current.lastError}
                </pre>
              </div>
            ) : (
              <Text type="supporting">Không có lỗi.</Text>
            )}
          </section>

          {error ? (
            <InlineErrorBanner
              message={error}
              isUnauthorized={isUnauthorized}
              loginNextPath="/admin/background-jobs"
              onRetry={() => setRevision((v) => v + 1)}
            />
          ) : (
            <>
              {/* Collapsible Payload section */}
              <section className="overflow-hidden rounded-xl border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-muted/30 px-4 py-2.5">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
                    aria-expanded={payloadOpen}
                    onClick={() => setPayloadOpen((open) => !open)}
                  >
                    <ChevronDown
                      className={`h-4 w-4 text-secondary transition-transform ${
                        payloadOpen ? "rotate-0" : "-rotate-90"
                      }`}
                      aria-hidden="true"
                    />
                    <span>Nội dung xử lý</span>
                  </button>

                  {payloadOpen && !loading && detail?.payload && hasEmailPreview ? (
                    <StatusFilterTabs
                      label="Chế độ xem nội dung"
                      size="sm"
                      value={effectiveMode}
                      onChange={(val) => setPayloadMode(val === "json" ? "json" : "preview")}
                      items={[
                        {
                          value: "preview",
                          label: "Email",
                          icon: <Mail className="h-3.5 w-3.5" aria-hidden="true" />,
                        },
                        {
                          value: "json",
                          label: "JSON",
                          icon: <Code className="h-3.5 w-3.5" aria-hidden="true" />,
                        },
                      ]}
                    />
                  ) : null}
                </div>

                {payloadOpen ? (
                  <div className="p-4">
                    {loading ? (
                      <div className="flex items-center gap-2.5 py-2 text-sm text-secondary" role="status">
                        <Spinner size="sm" />
                        <span>Đang tải nội dung xử lý…</span>
                      </div>
                    ) : !detail?.payload ? (
                      <Text type="supporting">Job này không có dữ liệu payload.</Text>
                    ) : effectiveMode === "preview" && parsedPayload.email ? (
                      <div className="flex flex-col gap-3">
                        <div className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm sm:grid-cols-2">
                          <div className="min-w-0">
                            <span className="block text-xs text-secondary">Người nhận</span>
                            <strong className="break-all font-semibold text-primary">
                              {parsedPayload.email.toEmail || "—"}
                            </strong>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-xs text-secondary">Tiêu đề</span>
                            <strong className="break-words font-semibold text-primary">
                              {parsedPayload.email.subject || "—"}
                            </strong>
                          </div>
                        </div>

                        {emailPreviewDoc ? (
                          <div className="overflow-hidden rounded-lg border border-border bg-surface">
                            <iframe
                              ref={iframeRef}
                              className="block w-full border-0"
                              style={{ height: `${frameHeight}px` }}
                              title={`Xem trước email của Job #${current.id}`}
                              srcDoc={emailPreviewDoc}
                              sandbox="allow-same-origin"
                              scrolling="no"
                              onLoad={(event) => syncAndObserveEmailFrame(event.currentTarget)}
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <CodeBlock
                        code={parsedPayload.prettyJson}
                        language="json"
                        width="100%"
                        maxHeight={420}
                        size="sm"
                        isWrapped
                        hasCopyButton
                        onCopy={() => showToast("success", "Đã sao chép nội dung payload.")}
                        onCopyError={() => showToast("error", "Không thể sao chép vào clipboard.")}
                      />
                    )}
                  </div>
                ) : null}
              </section>

              {/* Attempts History section */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    <History className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>Lịch sử thực thi</span>
                  </h3>
                  {!loading ? <TagBadge tone="neutral" label={`${attempts.length} lần`} /> : null}
                </div>

                {loading ? (
                  <div
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-surface p-4 text-sm text-secondary"
                    role="status"
                  >
                    <Spinner size="sm" />
                    <span>Đang tải lịch sử thực thi…</span>
                  </div>
                ) : attempts.length === 0 ? (
                  <div className="rounded-xl border border-border bg-surface px-4 py-3">
                    <Text type="supporting">Chưa có lịch sử thực thi cho job này.</Text>
                  </div>
                ) : (
                  <DataTable
                    data={attempts}
                    columns={attemptColumns}
                    idKey={(row) => String(row.id)}
                    density="compact"
                  />
                )}
              </section>
            </>
          )}
        </div>
      ) : null}
    </DetailDialog>
  );
}
