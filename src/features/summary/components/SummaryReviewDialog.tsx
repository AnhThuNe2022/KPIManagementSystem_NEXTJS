"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Info } from "lucide-react";
import {
  AppAsyncCombobox,
  AppCheckbox,
  AppForm,
  AppTextArea,
  FormDialog,
  InlineErrorBanner,
  useAppToast,
  type SearchableItem,
} from "@/components/ds";
import { userOrganizationApi } from "@/features/user/services/userOrganizationApi";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { summaryApi } from "../services/summaryApi";
import {
  REVIEW_CUSTOM_STATUS,
  type ReviewCustomUser,
  type SummaryDetail,
  type SummaryMode,
} from "../types";

export interface SummaryReviewTarget {
  kind: "approve" | "reject";
  rows: SummaryDetail[];
  all?: boolean;
}

interface DirectorAux {
  id: number | null;
  userId: string;
  systemCode?: string | null;
  jobTitle?: string | null;
  departmentName?: string | null;
  companyName?: string | null;
}

export function SummaryReviewDialog({
  target,
  mode,
  level,
  onClose,
  onProcessed,
}: {
  target: SummaryReviewTarget | null;
  mode: SummaryMode;
  level: number;
  onClose: () => void;
  onProcessed: (ids: number[]) => void;
}) {
  const showToast = useAppToast();
  const isApproving = target?.kind === "approve";
  const isHrSummary = mode === "HrSummary";
  const requiresManagers = isApproving && isHrSummary;

  const [remaining, setRemaining] = useState<SummaryDetail[]>([]);
  const [seniorManager, setSeniorManager] = useState<SearchableItem<DirectorAux> | null>(null);
  const [includeVerticalManager, setIncludeVerticalManager] = useState(false);
  const [verticalManager, setVerticalManager] = useState<SearchableItem<DirectorAux> | null>(null);
  const [managerError, setManagerError] = useState<string | null>(null);

  const [comment, setComment] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setRemaining(target.rows);
    setSeniorManager(null);
    setIncludeVerticalManager(false);
    setVerticalManager(null);
    setComment("");
    setSubmitError(null);
    setManagerError(null);
  }, [target]);

  const handleDirectorSearch = useCallback(
    async (query: string, signal: AbortSignal): Promise<SearchableItem<DirectorAux>[]> => {
      try {
        setManagerError(null);
        const list = await userOrganizationApi.searchAvailableDirectors(query, signal);
        if (signal.aborted) return [];
        return list.map((m) => {
          const numericId = Number(m.id);
          const parsedId =
            m.id !== "" && Number.isFinite(numericId) && numericId > 0 ? numericId : null;
          const uid = m.userId ?? "";
          const code = m.systemCode ?? m.employeeCode;
          const label = code ? `${m.userName} (${code})` : m.userName;
          return {
            id: String(parsedId ?? uid),
            label,
            auxiliaryData: {
              id: parsedId,
              userId: uid,
              systemCode: code,
              jobTitle: m.jobTitle ?? m.jobPositionName,
              departmentName: m.departmentName,
              companyName: m.companyName,
            },
          };
        });
      } catch (err) {
        if (!isAbortError(err) && !signal.aborted) {
          setManagerError(getErrorMessage(err, "Chưa tải được danh sách người duyệt."));
        }
        return [];
      }
    },
    [],
  );

  const renderDirectorItem = useCallback((item: SearchableItem<DirectorAux>) => {
    const aux = item.auxiliaryData;
    const sub = [aux?.jobTitle, aux?.departmentName, aux?.companyName]
      .filter(Boolean)
      .join(" · ");
    return (
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-primary">{item.label}</span>
        {sub ? <span className="truncate text-xs text-secondary">{sub}</span> : null}
      </div>
    );
  }, []);

  const handleSubmit = async () => {
    if (!target || isSubmitting || remaining.length === 0) return;
    if (requiresManagers && !seniorManager?.auxiliaryData) {
      setSubmitError("Vui lòng chọn QLCC nhận duyệt.");
      return;
    }
    if (requiresManagers && includeVerticalManager && !verticalManager?.auxiliaryData) {
      setSubmitError("Vui lòng chọn Quản lý ngành dọc.");
      return;
    }
    if (!isApproving && !comment.trim()) {
      setSubmitError("Vui lòng nhập lý do trả về.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const processed: number[] = [];
    let firstFailure: { row: SummaryDetail; cause: unknown } | null = null;
    let completed = false;

    try {
      if (isApproving) {
        const selectedManagers: ReviewCustomUser[] = [];
        if (requiresManagers && seniorManager?.auxiliaryData) {
          selectedManagers.push({
            Id: seniorManager.auxiliaryData.id,
            UserId: seniorManager.auxiliaryData.userId,
            StatusCustom: REVIEW_CUSTOM_STATUS.ManagerSeniorReviewing,
          });

          if (includeVerticalManager && verticalManager?.auxiliaryData) {
            selectedManagers.push({
              Id: verticalManager.auxiliaryData.id,
              UserId: verticalManager.auxiliaryData.userId,
              StatusCustom: REVIEW_CUSTOM_STATUS.VerticalManagerReviewing,
            });
          }
        }
        const ids = remaining.map((r) => r.evalId);
        await summaryApi.approve(ids, selectedManagers);
        processed.push(...ids);
      } else {
        // Sequential reject with partial-failure recovery
        for (const row of remaining) {
          try {
            await summaryApi.reject(row.evalId, level, comment.trim());
            processed.push(row.evalId);
          } catch (cause) {
            firstFailure ??= { row, cause };
            if (
              cause instanceof ApiRequestError &&
              (cause.status === 401 || cause.code === "UNAUTHORIZED")
            ) {
              break;
            }
          }
        }
        if (firstFailure) throw firstFailure.cause;
      }

      showToast(
        "success",
        `${isApproving ? (isHrSummary ? "Đã gửi duyệt" : "Đã duyệt") : "Đã trả về"} ${processed.length} bản đánh giá.`,
      );
      completed = true;
    } catch (cause) {
      const baseMsg = getErrorMessage(cause, "Chưa hoàn tất thao tác. Hãy thử lại.");
      const detailMsg = firstFailure
        ? `${firstFailure.row.userName} (${firstFailure.row.userId}) — ${baseMsg}`
        : baseMsg;
      setRemaining((current) => current.filter((row) => !processed.includes(row.evalId)));
      setSubmitError(detailMsg);
      showToast(
        processed.length > 0 ? "warning" : "error",
        processed.length > 0
          ? `Đã xử lý ${processed.length} hồ sơ. Các hồ sơ còn lại chưa hoàn tất: ${detailMsg}`
          : detailMsg,
      );
    } finally {
      if (processed.length > 0) onProcessed(processed);
      setIsSubmitting(false);
      if (completed) onClose();
    }
  };

  return (
    <FormDialog
      isOpen={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        isApproving
          ? isHrSummary
            ? "Chọn người nhận duyệt tiếp theo"
            : "Duyệt hồ sơ tổng hợp"
          : "Trả về hồ sơ tổng hợp"
      }
      subtitle={
        isApproving
          ? isHrSummary
            ? undefined
            : "Xác nhận phê duyệt các hồ sơ tổng hợp đã chọn."
          : "Ghi rõ nội dung cần điều chỉnh hoặc bổ sung."
      }
      isDirty={Boolean(
        comment.trim() || seniorManager || includeVerticalManager || verticalManager,
      )}
      isSubmitting={isSubmitting}
      submitLabel={
        isApproving
          ? isHrSummary
            ? "Tiếp tục duyệt"
            : "Xác nhận duyệt"
          : "Xác nhận trả về"
      }
      submitDisabled={
        remaining.length === 0 ||
        (isApproving
          ? requiresManagers &&
            (!seniorManager?.auxiliaryData ||
              (includeVerticalManager && !verticalManager?.auxiliaryData))
          : !comment.trim())
      }
      onSubmit={handleSubmit}
    >
      {target ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm">
            <div className="font-semibold text-primary">
              {remaining.length === 1
                ? remaining[0].userName
                : `${remaining.length} bản đánh giá`}
            </div>
            <div className="text-xs text-secondary">
              {remaining.length === 1
                ? `${remaining[0].userId} · ${remaining[0].companyCode}`
                : target.all
                  ? "Toàn bộ kết quả theo bộ lọc hiện tại"
                  : "Các hồ sơ đã chọn (bao gồm nhiều trang)"}
            </div>
          </div>

          {requiresManagers ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-blue-ring bg-blue-subtle px-3.5 py-2.5 text-xs font-medium text-blue-vivid">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Chọn QLCC bắt buộc. Bạn có thể gửi kèm hồ sơ đến quản lý ngành dọc.</span>
            </div>
          ) : null}

          {requiresManagers && managerError ? <InlineErrorBanner message={managerError} /> : null}

          {submitError ? <InlineErrorBanner title="Thao tác chưa hoàn tất" message={submitError} /> : null}

          {requiresManagers || !isApproving ? (
            <AppForm>
              {requiresManagers ? (
                <div className="flex flex-col gap-3.5">
                  <AppAsyncCombobox<DirectorAux>
                    label="QLCC nhận duyệt"
                    value={seniorManager}
                    onChange={(item) => {
                      setSeniorManager(item);
                      if (submitError) setSubmitError(null);
                    }}
                    onSearch={handleDirectorSearch}
                    renderItem={renderDirectorItem}
                    placeholder="Nhập tên hoặc mã để tìm QLCC..."
                    minQueryLength={0}
                    debounceMs={300}
                    isRequired
                    isDisabled={isSubmitting}
                  />

                  <AppCheckbox
                    label="Gửi kèm quản lý ngành dọc"
                    value={includeVerticalManager}
                    isDisabled={isSubmitting}
                    onChange={(checked) => {
                      setIncludeVerticalManager(checked);
                      if (!checked) setVerticalManager(null);
                      if (submitError) setSubmitError(null);
                    }}
                  />

                  {includeVerticalManager ? (
                    <AppAsyncCombobox<DirectorAux>
                      label="Quản lý ngành dọc"
                      value={verticalManager}
                      onChange={(item) => {
                        setVerticalManager(item);
                        if (submitError) setSubmitError(null);
                      }}
                      onSearch={handleDirectorSearch}
                      renderItem={renderDirectorItem}
                      placeholder="Nhập tên hoặc mã để tìm quản lý ngành dọc..."
                      minQueryLength={0}
                      debounceMs={300}
                      isRequired
                      isDisabled={isSubmitting}
                    />
                  ) : null}
                </div>
              ) : (
                <AppTextArea
                  label="Lý do trả về"
                  value={comment}
                  onChange={(val) => {
                    setComment(val);
                    if (submitError) setSubmitError(null);
                  }}
                  placeholder="Nhập nội dung cần bổ sung hoặc điều chỉnh..."
                  rows={4}
                  isRequired
                  isDisabled={isSubmitting}
                />
              )}
            </AppForm>
          ) : null}
        </div>
      ) : null}
    </FormDialog>
  );
}
