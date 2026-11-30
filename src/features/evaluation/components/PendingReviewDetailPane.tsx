"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { ButtonGroup } from "@astryxdesign/core/ButtonGroup";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  Send,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import {
  AppButton,
  AppForm,
  AppIconButton,
  AppTextArea,
  ApprovalTimeline,
  CompanyChip,
  EvaluationStatusBadge,
  UserIdentityCell,
  type TimelineEntry,
} from "@/components/ds";
import { UserRoleSystem, type ReviewRole } from "@/features/auth/types";
import { formatDateTime, formatScore } from "@/lib/format/formatters";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { generalHrEvaluationApi } from "../services/generalHrEvaluationApi";
import type {
  ApprovalHistoryEntry,
  EvaluationApprover,
  PendingEvaluationDto,
} from "../types";

export interface PendingReviewDetailPaneProps {
  item: PendingEvaluationDto;
  level: ReviewRole;
  currentIndex: number;
  totalInList: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRejectConfirm: (item: PendingEvaluationDto, reason: string) => Promise<void>;
  /** True when rendered inside a narrow/mobile DetailDialog wrapper */
  embeddedInDialog?: boolean;
}

export function PendingReviewDetailPane({
  item,
  level,
  currentIndex,
  totalInList,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onRejectConfirm,
  embeddedInDialog = false,
}: PendingReviewDetailPaneProps) {
  const hr = level === UserRoleSystem.HR;

  const [history, setHistory] = useState<ApprovalHistoryEntry[]>([]);
  const [approvers, setApprovers] = useState<EvaluationApprover[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  // Inline reject drawer state — resets cleanly whenever switching to another evaluation
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    setRejectOpen(false);
    setRejectReason("");
    setRejectError(null);
  }, [item.id, item.stepId]);

  useEffect(() => {
    const ctrl = new AbortController();
    setMetaLoading(true);
    setMetaError(null);

    Promise.allSettled([
      generalHrEvaluationApi.getApprovalHistory(item.id, ctrl.signal),
      generalHrEvaluationApi.getApprovers(item.id, ctrl.signal),
    ])
      .then(([histRes, stepRes]) => {
        if (ctrl.signal.aborted) return;
        setHistory(histRes.status === "fulfilled" ? histRes.value : []);
        setApprovers(stepRes.status === "fulfilled" ? stepRes.value : []);
        const rejected = [histRes, stepRes].find((r) => r.status === "rejected");
        if (rejected && rejected.status === "rejected" && !isAbortError(rejected.reason)) {
          setMetaError(getErrorMessage(rejected.reason, "Chưa tải được lịch sử phê duyệt."));
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setMetaLoading(false);
      });

    return () => ctrl.abort();
  }, [item.id]);

  const timelineEntries = useMemo<TimelineEntry[]>(
    () =>
      [...history].reverse().map((entry, idx) => ({
        id: entry.approvalId ?? `${item.id}-hist-${idx}`,
        actorName: entry.approverName?.trim() || "Người xử lý",
        roleOrLevel: entry.approvalLevel || undefined,
        status: entry.status || undefined,
        statusLabel: entry.statusValue || undefined,
        comment: entry.comment || undefined,
        timestamp: entry.createdAt || undefined,
      })),
    [history, item.id],
  );

  const handleSubmitInlineReject = async () => {
    if (!rejectReason.trim()) {
      setRejectError("Vui lòng nhập rõ lý do cần bổ sung hoặc chỉnh sửa.");
      return;
    }
    setRejectError(null);
    setRejecting(true);
    try {
      await onRejectConfirm(item, rejectReason);
      setRejectOpen(false);
      setRejectReason("");
    } catch (cause) {
      setRejectError(getErrorMessage(cause, "Không thể từ chối hồ sơ. Vui lòng thử lại."));
    } finally {
      setRejecting(false);
    }
  };

  const employeeCode = item.sysTemCode || item.userCode || "—";

  return (
    <div
      className={
        embeddedInDialog
          ? "flex flex-col gap-4"
          : "ds-inbox-panel flex h-full min-h-0 flex-col overflow-hidden"
      }
    >
      {/* Dossier Header */}
      <div
        className={
          embeddedInDialog
            ? "flex flex-wrap items-start justify-between gap-2.5 border-b border-border pb-3"
            : "ds-inbox-detail-head flex shrink-0 flex-wrap items-center justify-between gap-2.5 px-4 py-2.5"
        }
      >
        <div className="min-w-[200px] flex-1">
          <UserIdentityCell
            name={item.userName}
            code={employeeCode}
            companyCode={item.companyCode}
            department={item.departmentName}
            size="sm"
          />
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
          <div className="min-w-0 max-w-[240px]">
            <EvaluationStatusBadge
              status={item.status}
              isRejected={item.isRejected}
              displayLabel={item.isRejected ? "Bị trả lại" : undefined}
              compact
            />
          </div>

          {!embeddedInDialog && totalInList > 1 ? (
            <div className="inline-flex shrink-0 items-center gap-1.5">
              <span className="text-xs font-semibold tabular-nums text-secondary">
                {currentIndex + 1}/{totalInList}
              </span>
              <ButtonGroup label="Điều hướng hồ sơ" size="sm">
                <AppIconButton
                  label="Hồ sơ trước"
                  tooltip="Hồ sơ trước (K)"
                  variant="secondary"
                  size="sm"
                  isDisabled={!hasPrev}
                  icon={<ChevronLeft className="h-4 w-4" />}
                  onClick={onPrev}
                />
                <AppIconButton
                  label="Hồ sơ tiếp theo"
                  tooltip="Hồ sơ tiếp theo (J)"
                  variant="secondary"
                  size="sm"
                  isDisabled={!hasNext}
                  icon={<ChevronRight className="h-4 w-4" />}
                  onClick={onNext}
                />
              </ButtonGroup>
            </div>
          ) : null}
        </div>
      </div>

      {/* Scrollable Dossier Body */}
      <div
        className={
          embeddedInDialog
            ? "flex flex-col gap-3.5"
            : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3"
        }
      >
        <div className="flex flex-col gap-3.5">
          {/* 3 Compact Snapshot Tiles */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="ds-inbox-kpi-tile" data-tone="blue">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Star className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">Điểm tự đánh giá</span>
              </div>
              <div className="ds-inbox-kpi-value mt-1">
                {formatScore(item.selfScore)}
                {item.selfScore !== null && item.selfScore !== undefined ? (
                  <span className="ml-1 text-xs font-medium text-secondary">/ 100</span>
                ) : null}
              </div>
            </div>

            <div className="ds-inbox-kpi-tile" data-tone="purple">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">Kỳ đánh giá</span>
              </div>
              <div className="ds-inbox-kpi-value mt-1 truncate" title={item.periodLabel || undefined}>
                {item.periodLabel || "—"}
              </div>
            </div>

            <div className="ds-inbox-kpi-tile">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <Clock className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
                <span className="truncate">Thời điểm gửi</span>
              </div>
              <div className="mt-1.5 truncate text-sm font-bold tabular-nums text-primary">
                {formatDateTime(item.submittedDate)}
              </div>
            </div>
          </div>

          {/* Previous Rejection Reason Alert (only when rejected) */}
          {item.isRejected && item.reason ? (
            <Banner
              status="warning"
              title="Lý do trả lại trước đó"
              description={item.reason}
            />
          ) : null}

          {/* Approver Steps Strip (real /evaluation/[id]/steps) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-secondary">
                <Users className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Người duyệt theo bước</span>
              </div>
              {item.companyCode ? <CompanyChip companyCode={item.companyCode} size="sm" /> : null}
            </div>

            {metaLoading ? (
              <div className="flex flex-wrap gap-2">
                <Skeleton width={168} height={42} radius={3} index={0} />
                <Skeleton width={168} height={42} radius={3} index={1} />
              </div>
            ) : approvers.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {approvers.map((step, idx) => (
                  <div
                    key={`${step.id}-${idx}`}
                    className="ds-inbox-step-chip"
                    data-approved={step.isApprove ? "true" : undefined}
                  >
                    {step.isApprove ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0 leading-tight">
                      <div className="truncate text-xs font-bold text-primary">
                        {step.userName || `Bước ${idx + 1}`}
                      </div>
                      <div className="mt-0.5 text-[11px] opacity-85">
                        {step.isApprove
                          ? step.approvalDate
                            ? `Đã duyệt · ${formatDateTime(step.approvalDate)}`
                            : "Đã duyệt"
                          : "Đang chờ xử lý"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-secondary">Chưa có danh sách bước phê duyệt chi tiết.</p>
            )}
          </div>

          {/* Live Approval Timeline (real /evaluation/[id]/approval-history) */}
          <div className="flex flex-col gap-2.5 border-t border-border pt-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-secondary">
              <FileCheck2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Lịch sử xử lý hồ sơ</span>
            </div>

            {metaError ? (
              <Banner status="warning" title="Lưu ý" description={metaError} />
            ) : null}

            {metaLoading ? (
              <div className="flex flex-col gap-2.5">
                <Skeleton width="100%" height={68} radius={3} index={0} />
                <Skeleton width="100%" height={68} radius={3} index={1} />
              </div>
            ) : (
              <ApprovalTimeline
                entries={timelineEntries}
                emptyLabel="Chưa ghi nhận mốc phê duyệt nào cho hồ sơ này."
                highlightFirst
              />
            )}
          </div>
        </div>
      </div>

      {/* Pinned Action Footer with Inline Reject Box */}
      <div
        className={
          embeddedInDialog
            ? "flex flex-col gap-2.5 border-t border-border pt-3"
            : "flex shrink-0 flex-col gap-2.5 border-t border-border bg-surface px-4 py-2.5"
        }
      >
        {rejectOpen ? (
          <div className="ds-inbox-reject-box ds-fade-in flex flex-col gap-3">
            {rejectError ? (
              <Banner status="error" title="Không thể từ chối" description={rejectError} />
            ) : null}
            <AppForm>
              <AppTextArea
                label={`Lý do trả lại hồ sơ của ${item.userName || "nhân viên"}`}
                value={rejectReason}
                onChange={(v) => {
                  setRejectReason(v);
                  if (rejectError) setRejectError(null);
                }}
                placeholder="Nhập rõ nội dung cần nhân viên bổ sung hoặc chỉnh sửa..."
                rows={3}
                isRequired
              />
            </AppForm>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <AppButton
                label="Hủy"
                variant="secondary"
                size="sm"
                isDisabled={rejecting}
                onClick={() => {
                  setRejectOpen(false);
                  setRejectReason("");
                  setRejectError(null);
                }}
              />
              <AppButton
                label="Xác nhận từ chối"
                variant="destructive"
                size="sm"
                icon={<Send className="h-3.5 w-3.5" />}
                isLoading={rejecting}
                onClick={handleSubmitInlineReject}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
              <span>
                Vai trò xử lý:{" "}
                <strong className="font-semibold text-primary">
                  {hr ? "Nhân sự (HR)" : "Quản lý"}
                </strong>
              </span>
              {!embeddedInDialog && totalInList > 1 ? (
                <span className="hidden items-center gap-1 sm:inline-flex">
                  <span>· Phím</span>
                  <Kbd keys="J" />
                  <Kbd keys="K" />
                  <span>đổi hồ sơ</span>
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <AppButton
                label="Từ chối / Trả lại"
                variant="destructive"
                size="sm"
                icon={<XCircle className="h-4 w-4" />}
                onClick={() => setRejectOpen(true)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
