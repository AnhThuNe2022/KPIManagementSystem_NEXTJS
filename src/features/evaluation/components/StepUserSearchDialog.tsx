"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, RefreshCw, UserPlus, Users } from "lucide-react";
import {
  AppButton,
  AppPagination,
  AppTextInput,
  FormDialog,
  InlineErrorBanner,
  LoadingOverlay,
  UserIdentityCell,
} from "@/components/ds";
import { resolveEvaluationStatus } from "@/design-system/registries";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { generalHrEvaluationApi } from "../services/generalHrEvaluationApi";
import type { StepSearchUserOption, TemplateStatusOption } from "../types";
import {
  resolveConditionDisplayLabel,
  resolveConditionTone,
  resolveLevelStatusKey,
  resolveRoleDisplayLabel,
  resolveRoleEnumString,
  STEP_ADD_TAG_CLASS,
  STEP_DUP_TAG_CLASS,
  STEP_ROLE_PILL_CLASS,
  STEP_TONE_VARS,
  type StepStatusTone,
} from "../utils/evaluationStepLabels";

export function StepStatusPill({
  label,
  tone,
}: {
  label: string;
  tone: StepStatusTone;
}) {
  return (
    <span
      className={`inline-flex min-h-6 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-bold leading-[1.2] ${STEP_TONE_VARS[tone]}`}
      title={label}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sb-dot)]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function StepUserSearchDialog({
  isOpen,
  level,
  existingKeys,
  selectionMode = "multiple",
  onClose,
  onConfirmAdd,
}: {
  isOpen: boolean;
  level: TemplateStatusOption | null;
  existingKeys: Set<string>;
  selectionMode?: "multiple" | "single";
  onClose: () => void;
  onConfirmAdd: (users: StepSearchUserOption[]) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);

  const [results, setResults] = useState<StepSearchUserOption[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMap, setSelectedMap] = useState<Map<string, StepSearchUserOption>>(new Map());
  const [duplicateNotice, setDuplicateNotice] = useState<string | null>(null);

  const fetchCtrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setKeyword("");
    setDebouncedKeyword("");
    setPage(1);
    setResults([]);
    setTotal(0);
    setError(null);
    setSelectedMap(new Map());
    setDuplicateNotice(null);
  }, [isOpen, level?.id, level?.status]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setDebouncedKeyword(keyword.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [isOpen, keyword]);

  const fetchUsers = useCallback(async () => {
    if (!isOpen || !level) return;
    fetchCtrlRef.current?.abort();
    const ctrl = new AbortController();
    fetchCtrlRef.current = ctrl;

    setIsLoading(true);
    setError(null);
    try {
      const res = await generalHrEvaluationApi.searchStepUsers(
        {
          page,
          pageSize,
          keyword: debouncedKeyword,
          conditionStatus: level.conditionStatus ?? "",
          statusCondition: resolveLevelStatusKey(level),
          roleCondition: resolveRoleEnumString(level.role),
        },
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      setResults(res.items);
      setTotal(res.total);
    } catch (err) {
      if (!isAbortError(err) && !ctrl.signal.aborted) {
        setError(getErrorMessage(err, "Không thể tìm kiếm danh sách nhân sự."));
        setResults([]);
        setTotal(0);
      }
    } finally {
      if (!ctrl.signal.aborted) setIsLoading(false);
    }
  }, [debouncedKeyword, isOpen, level, page, pageSize]);

  useEffect(() => {
    void fetchUsers();
    return () => fetchCtrlRef.current?.abort();
  }, [fetchUsers]);

  const getRowKey = (item: StepSearchUserOption) =>
    `${item.userId.trim()}-${item.userOrganizationId}`;

  const handleToggleUser = (candidate: StepSearchUserOption) => {
    const uid = candidate.userId.trim();
    if (!uid) return;
    const rowKey = getRowKey(candidate);

    if (existingKeys.has(rowKey)) {
      setDuplicateNotice(
        `Người dùng ${candidate.fullName}${candidate.systemCode ? ` (${candidate.systemCode})` : ""} đã tồn tại trong bước này.`,
      );
      return;
    }

    setDuplicateNotice(null);
    setSelectedMap((prev) => {
      if (selectionMode === "single") {
        if (prev.has(rowKey)) return new Map();
        return new Map([[rowKey, candidate]]);
      }
      const next = new Map(prev);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.set(rowKey, candidate);
      }
      return next;
    });
  };

  const selectedCount = selectedMap.size;
  const conditionTone = resolveConditionTone(level?.conditionStatus);
  const roleLabel = level ? resolveRoleDisplayLabel(level.role, level.roleName) : "";
  const stepLabel = level
    ? level.displayStatus?.trim() ||
      level.name?.trim() ||
      resolveEvaluationStatus(level.stepStatus || level.status).label
    : "";

  return (
    <FormDialog
      isOpen={isOpen && Boolean(level)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={680}
      title={
        <div className="flex items-center gap-2.5">
          <span className="ds-section-icon" data-tone="blue" aria-hidden="true">
            {selectionMode === "single" ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
          </span>
          <span>
            {selectionMode === "single" ? "Đổi người thực hiện" : "Thêm người thực hiện"}
          </span>
        </div>
      }
      subtitle={
        level
          ? selectionMode === "single"
            ? `Chọn nhân sự thay thế cho bước "${stepLabel}"`
            : `Tìm và chọn nhân sự cho bước "${stepLabel}"`
          : undefined
      }
      cancelLabel="Đóng"
      submitLabel={
        selectionMode === "single"
          ? "Chọn thay thế"
          : selectedCount > 0
            ? `Thêm ${selectedCount} người`
            : "Thêm vào bước"
      }
      submitDisabled={selectedCount === 0}
      isDirty={selectedCount > 0}
      onSubmit={() => {
        if (!selectedCount) return;
        onConfirmAdd(Array.from(selectedMap.values()));
      }}
    >
      {level ? (
        <div className="flex flex-col gap-3.5">
          {/* Step Context Pills */}
          {roleLabel || level.conditionStatus ? (
            <div className="ds-form-section flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="flex flex-wrap items-center gap-2">
                {roleLabel ? <span className={STEP_ROLE_PILL_CLASS}>{roleLabel}</span> : null}
                {level.conditionStatus ? (
                  <StepStatusPill
                    label={resolveConditionDisplayLabel(level)}
                    tone={conditionTone}
                  />
                ) : null}
              </div>
              <span className="text-xs font-medium text-secondary">
                Đã có <strong className="text-primary">{existingKeys.size}</strong> người trong
                bước
              </span>
            </div>
          ) : null}

          {/* Search Input */}
          <AppTextInput
            label="Tìm kiếm nhân sự"
            type="search"
            hasClear
            startIcon="search"
            value={keyword}
            onChange={(val) => {
              setKeyword(val);
              setDuplicateNotice(null);
            }}
            placeholder="Nhập họ tên, mã nhân viên hoặc phòng ban..."
          />

          {duplicateNotice ? <InlineErrorBanner message={duplicateNotice} /> : null}
          {error ? <InlineErrorBanner message={error} /> : null}

          {/* Search Result List */}
          {isLoading ? (
            <LoadingOverlay label="Đang tìm kiếm nhân sự..." />
          ) : results.length === 0 ? (
            <div className="ds-empty-dropzone min-h-[160px]">
              <Users className="h-5 w-5 text-secondary opacity-70" aria-hidden="true" />
              <div className="text-sm font-semibold text-primary">Không tìm thấy nhân sự phù hợp</div>
              <p className="max-w-xs text-xs text-secondary">
                Thử từ khóa khác theo tên hoặc mã hệ thống (VD: DC0...).
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-secondary">
                <span>
                  Tìm thấy <strong className="text-primary">{total}</strong> kết quả
                </span>
                {selectedCount > 0 ? (
                  <AppButton
                    label={`Bỏ chọn (${selectedCount})`}
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedMap(new Map())}
                  />
                ) : null}
              </div>

              <ul className="flex max-h-[300px] flex-col gap-1.5 overflow-y-auto pr-1">
                {results.map((item) => {
                  const rowKey = getRowKey(item);
                  const alreadyInStep = existingKeys.has(rowKey);
                  const isChecked = selectedMap.has(rowKey);

                  return (
                    <li key={rowKey}>
                      <button
                        type="button"
                        onClick={() => handleToggleUser(item)}
                        className="group/pick flex w-full cursor-pointer items-center gap-3 rounded-[11px] border border-border bg-card px-3 py-[9px] transition-[border-color,background-color] duration-150 hover:data-[duplicate=false]:border-[var(--ribbon-blue-border)] hover:data-[duplicate=false]:bg-[color-mix(in_srgb,var(--ribbon-blue-bg)_28%,var(--color-background-surface))] data-[duplicate=true]:bg-[var(--color-background-muted)] data-[duplicate=true]:opacity-[0.62] data-[selected=true]:border-[var(--deoca-blue)] data-[selected=true]:bg-[color-mix(in_srgb,var(--ribbon-blue-bg)_52%,var(--color-background-surface))]"
                        data-selected={isChecked ? "true" : "false"}
                        data-duplicate={alreadyInStep ? "true" : "false"}
                      >
                        <span
                          className="inline-grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] border-[var(--color-border-emphasized)] bg-card text-[var(--shell-on-wedge)] group-data-[duplicate=true]/pick:border-[var(--ribbon-neutral-dot)] group-data-[duplicate=true]/pick:bg-[var(--ribbon-neutral-dot)] data-[checked=true]:border-[var(--deoca-blue)] data-[checked=true]:bg-[var(--deoca-blue)]"
                          data-checked={isChecked || alreadyInStep ? "true" : "false"}
                          aria-hidden="true"
                        >
                          {isChecked || alreadyInStep ? (
                            <Check className="h-3 w-3" />
                          ) : null}
                        </span>

                        <div className="min-w-0 flex-1 text-left">
                          <UserIdentityCell
                            name={item.fullName}
                            code={item.systemCode || item.employeeCode || undefined}
                            companyCode={item.companyCode || undefined}
                            department={
                              [item.jobTitle, item.departmentName, item.companyName]
                                .filter(Boolean)
                                .join(" · ") || undefined
                            }
                            size="sm"
                          />
                        </div>

                        {alreadyInStep ? (
                          <span className={`${STEP_DUP_TAG_CLASS} shrink-0`}>Đã có</span>
                        ) : isChecked ? (
                          <span className={`${STEP_ADD_TAG_CLASS} shrink-0`}>Sẽ thêm</span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {total > pageSize ? (
                <div className="pt-1">
                  <AppPagination
                    page={page}
                    pageSize={pageSize}
                    totalItems={total}
                    itemLabel="nhân sự"
                    onPageChange={setPage}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </FormDialog>
  );
}
