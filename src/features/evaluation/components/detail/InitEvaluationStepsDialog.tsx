"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Trash2, UserCheck, UserCog, UserPlus, Users } from "lucide-react";
import {
  AppButton,
  AppIconButton,
  FormDialog,
  InlineErrorBanner,
  LoadingOverlay,
  UserIdentityCell,
  useAppToast,
} from "@/components/ds";
import { EvaluationStatus, resolveEvaluationStatus } from "@/design-system/registries";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import { generalHrEvaluationApi } from "../../services/generalHrEvaluationApi";
import type {
  EvaluationStepAssignmentDto,
  InitEvaluationStepItem,
  KPIEvaluationDto,
  StepSearchUserOption,
  TemplateStatusOption,
} from "../../types";
import {
  resolveConditionDisplayLabel,
  resolveConditionTone,
  resolveRoleDisplayLabel,
  resolveStepDisplayLabel,
} from "../../utils/evaluationStepLabels";
import { StepUserSearchDialog } from "../StepUserSearchDialog";

interface SelectedEvaluatorRow {
  rowKey: string;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
  fullName: string;
  userName: string | null;
  systemCode: string | null;
  suggested: boolean;
}

const NON_SELECTABLE_STATUS_KEYS = new Set<string>([
  EvaluationStatus.Unknown,
  EvaluationStatus.Drafted,
  EvaluationStatus.Rejected,
  EvaluationStatus.Over,
]);

export interface InitEvaluationStepsDialogProps {
  isOpen: boolean;
  templatePeriodId: number;
  onClose: () => void;
  onCreated: (evaluation: KPIEvaluationDto) => void;
}

export function InitEvaluationStepsDialog({
  isOpen,
  templatePeriodId,
  onClose,
  onCreated,
}: InitEvaluationStepsDialogProps) {
  const showToast = useAppToast();
  const loadCtrlRef = useRef<AbortController | null>(null);

  const [levels, setLevels] = useState<TemplateStatusOption[]>([]);
  const [generatedSteps, setGeneratedSteps] = useState<EvaluationStepAssignmentDto[]>([]);
  const [selectedRows, setSelectedRows] = useState<SelectedEvaluatorRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [addTargetLevel, setAddTargetLevel] = useState<TemplateStatusOption | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<{
    row: SelectedEvaluatorRow;
    level: TemplateStatusOption;
  } | null>(null);

  const loadSteps = useCallback(async (periodId: number, signal: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);
    setActionError(null);
    try {
      const [levelsRes, generatedRes] = await Promise.allSettled([
        generalHrEvaluationApi.getTemplateLevels({ templatePeriodId: periodId }, signal),
        generalHrEvaluationApi.generateEvaluationSteps({ templatePeriodId: periodId }, signal),
      ]);
      if (signal.aborted) return;

      if (levelsRes.status === "rejected" && generatedRes.status === "rejected") {
        const firstErr = !isAbortError(generatedRes.reason)
          ? generatedRes.reason
          : levelsRes.reason;
        throw firstErr;
      }

      const rawLevels = levelsRes.status === "fulfilled" ? levelsRes.value : [];
      const rawGenerated = generatedRes.status === "fulfilled" ? generatedRes.value : [];

      const sortedLevels = [...rawLevels].sort((a, b) => {
        const la = a.level ?? Number.MAX_SAFE_INTEGER;
        const lb = b.level ?? Number.MAX_SAFE_INTEGER;
        return la - lb;
      });

      setLevels(sortedLevels);
      setGeneratedSteps(rawGenerated);

      const initialRows: SelectedEvaluatorRow[] = [];
      const seen = new Set<string>();
      for (const step of rawGenerated) {
        const uid = step.userId.trim();
        if (!uid || step.templateLevelId <= 0) continue;
        const dedupKey = `${step.templateLevelId}:${uid}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        initialRows.push({
          rowKey: `gen-${step.templateLevelId}-${uid}-${step.userOrganizationId ?? 0}`,
          templateLevelId: step.templateLevelId,
          userId: uid,
          userOrganizationId: step.userOrganizationId ?? 0,
          fullName: step.fullName || step.userName || uid,
          userName: step.userName,
          systemCode: step.systemCode,
          suggested: true,
        });
      }
      setSelectedRows(initialRows);
    } catch (err) {
      if (!isAbortError(err) && !signal.aborted) {
        setLoadError(getErrorMessage(err, "Không thể tải danh sách bước phê duyệt của kỳ đánh giá."));
      }
    } finally {
      if (!signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !templatePeriodId) return;
    setLevels([]);
    setGeneratedSteps([]);
    setSelectedRows([]);
    setAddTargetLevel(null);
    setReplaceTarget(null);
    setActionError(null);

    loadCtrlRef.current?.abort();
    const ctrl = new AbortController();
    loadCtrlRef.current = ctrl;
    void loadSteps(templatePeriodId, ctrl.signal);
    return () => {
      ctrl.abort();
      if (loadCtrlRef.current === ctrl) loadCtrlRef.current = null;
    };
  }, [isOpen, loadSteps, templatePeriodId]);

  // Hiển thị đầy đủ mọi bước duyệt trả về từ generate-evaluation-steps (kể cả bước chưa có userIdStr gợi ý như Phó giám đốc / Giám đốc ban để người dùng chọn)
  const effectiveLevels = useMemo<TemplateStatusOption[]>(() => {
    const validGeneratedSteps = generatedSteps.filter(
      (step) => Number.isFinite(step.templateLevelId) && step.templateLevelId > 0,
    );
    const generatedLevelIds = new Set(validGeneratedSteps.map((step) => step.templateLevelId));

    const seenLevelIds = new Set<number>();
    const filteredLevels = levels.filter((lvl) => {
      const id = Number(lvl.id ?? 0);
      if (!Number.isFinite(id) || id <= 0 || seenLevelIds.has(id)) return false;
      if (generatedLevelIds.size > 0) {
        if (!generatedLevelIds.has(id)) return false;
        seenLevelIds.add(id);
        return true;
      }
      const spec = resolveEvaluationStatus(lvl.stepStatus ?? lvl.status);
      if (NON_SELECTABLE_STATUS_KEYS.has(spec.key)) return false;
      seenLevelIds.add(id);
      return true;
    });

    const knownIds = new Set(filteredLevels.map((lvl) => Number(lvl.id)));
    const extras = new Map<number, TemplateStatusOption>();
    for (const step of validGeneratedSteps) {
      if (
        step.templateLevelId > 0 &&
        !knownIds.has(step.templateLevelId) &&
        !extras.has(step.templateLevelId)
      ) {
        extras.set(step.templateLevelId, {
          id: step.templateLevelId,
          status: Number(step.status ?? 0) || 0,
          stepStatus: typeof step.status === "string" ? step.status : null,
          name:
            resolveStepDisplayLabel(step.statusName, null, step.status) ||
            `Bước #${step.templateLevelId}`,
          role: step.role,
          roleName: step.roleName,
          conditionStatus: step.conditionStatus,
          isRequired: step.isRequired,
        });
      }
    }

    return [...filteredLevels, ...extras.values()];
  }, [generatedSteps, levels]);

  const rowsByLevelId = useMemo(() => {
    const map = new Map<number, SelectedEvaluatorRow[]>();
    for (const lvl of effectiveLevels) {
      const id = Number(lvl.id ?? 0);
      if (id > 0) map.set(id, []);
    }
    for (const row of selectedRows) {
      const list = map.get(row.templateLevelId) ?? [];
      list.push(row);
      map.set(row.templateLevelId, list);
    }
    return map;
  }, [effectiveLevels, selectedRows]);

  const activeDialogLevel = replaceTarget ? replaceTarget.level : addTargetLevel;

  const existingUserIdsForTarget = useMemo(() => {
    if (!activeDialogLevel) return new Set<string>();
    const levelId = Number(activeDialogLevel.id ?? 0);
    const rows = rowsByLevelId.get(levelId) ?? [];
    return new Set(
      rows
        .filter((r) => !replaceTarget || r.rowKey !== replaceTarget.row.rowKey)
        .map((r) => r.userId.trim())
        .filter(Boolean),
    );
  }, [activeDialogLevel, replaceTarget, rowsByLevelId]);

  const handleConfirmAddUsers = (users: StepSearchUserOption[]) => {
    if (!addTargetLevel) return;
    const templateLevelId = Number(addTargetLevel.id ?? 0);
    if (!templateLevelId) return;

    const currentRows = rowsByLevelId.get(templateLevelId) ?? [];
    const activeSet = new Set(currentRows.map((r) => r.userId.trim()));
    const nextRows: SelectedEvaluatorRow[] = [];

    for (const user of users) {
      const uid = user.userId.trim();
      if (!uid || activeSet.has(uid)) continue;
      activeSet.add(uid);
      nextRows.push({
        rowKey: `pick-${templateLevelId}-${uid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        templateLevelId,
        userId: uid,
        userOrganizationId: user.userOrganizationId,
        fullName: user.fullName,
        userName: user.userName,
        systemCode: user.systemCode,
        suggested: false,
      });
    }

    if (nextRows.length > 0) {
      setSelectedRows((prev) => [...prev, ...nextRows]);
      setActionError(null);
    }
    setAddTargetLevel(null);
  };

  const handleConfirmReplaceUser = (users: StepSearchUserOption[]) => {
    if (!replaceTarget || users.length === 0) {
      setReplaceTarget(null);
      return;
    }
    const candidate = users[0];
    const uid = candidate.userId.trim();
    if (!uid) {
      setReplaceTarget(null);
      return;
    }
    setSelectedRows((prev) =>
      prev.map((item) =>
        item.rowKey === replaceTarget.row.rowKey
          ? {
              ...item,
              userId: uid,
              userOrganizationId: candidate.userOrganizationId,
              fullName: candidate.fullName,
              userName: candidate.userName,
              systemCode: candidate.systemCode,
              suggested: false,
            }
          : item,
      ),
    );
    setActionError(null);
    setReplaceTarget(null);
  };

  const handleRemoveRow = (rowKey: string) => {
    setActionError(null);
    setSelectedRows((prev) => prev.filter((item) => item.rowKey !== rowKey));
  };

  const handleSubmit = async () => {
    if (isSubmitting || isLoading) return;

    const missingRequired = effectiveLevels.filter((lvl) => {
      const id = Number(lvl.id ?? 0);
      const isReq = Boolean(lvl.isRequired || lvl.isAllUserApproveRequired);
      return isReq && (rowsByLevelId.get(id)?.length ?? 0) === 0;
    });

    if (missingRequired.length > 0) {
      const names = missingRequired.map((lvl) => resolveConditionDisplayLabel(lvl)).join(", ");
      const msg = `Vui lòng chọn ít nhất 1 người thực hiện cho bước bắt buộc: ${names}.`;
      setActionError(msg);
      showToast("warning", msg, "kpi-init-steps-req");
      return;
    }

    if (selectedRows.length === 0) {
      const msg = "Vui lòng chọn ít nhất 1 người đánh giá trước khi tạo phiếu.";
      setActionError(msg);
      showToast("warning", msg, "kpi-init-steps-empty");
      return;
    }

    setIsSubmitting(true);
    setActionError(null);

    const payloadSteps: InitEvaluationStepItem[] = selectedRows.map((row) => ({
      templateLevelId: row.templateLevelId,
      userId: row.userId,
      userOrganizationId: row.userOrganizationId,
    }));

    try {
      const created = await evaluationFormApi.getMy(templatePeriodId, undefined, payloadSteps);
      // Phiếu vừa tạo có thể chỉ trả mã người chấm, chưa có tên để dựng cột quản lý.
      const namesByOrgId = new Map(
        selectedRows.map((row) => [row.userOrganizationId, row.fullName]),
      );
      showToast("success", "Đã khởi tạo phiếu đánh giá KPI thành công.", "kpi-init-steps-ok");
      onCreated({
        ...created,
        items: created.items.map((item) => {
          if (item.userOrganizationName?.trim() || !item.userOrganizationId) return item;
          const name = namesByOrgId.get(item.userOrganizationId);
          return name ? { ...item, userOrganizationName: name } : item;
        }),
      });
    } catch (err) {
      const msg = getErrorMessage(err, "Không thể khởi tạo phiếu đánh giá với danh sách bước đã chọn.");
      setActionError(msg);
      showToast("error", msg, "kpi-init-steps-err");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <FormDialog
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        width={920}
        title={
          <div className="flex items-center gap-2.5">
            <span className="ds-section-icon" data-tone="blue" aria-hidden="true">
              <UserCog className="h-4 w-4" />
            </span>
            <span>Chọn người đánh giá để tạo phiếu</span>
          </div>
        }
        subtitle="Bản đánh giá này yêu cầu chọn người thực hiện các bước duyệt trước khi khởi tạo."
        cancelLabel="Đóng"
        submitLabel="Xác nhận & Tạo phiếu"
        isDirty={selectedRows.length > 0}
        isSubmitting={isSubmitting}
        submitDisabled={isLoading || Boolean(loadError) || selectedRows.length === 0}
        extraFooter={
          <span className="text-xs text-secondary tabular-nums">
            Đã chọn <strong className="font-semibold text-primary">{selectedRows.length}</strong>{" "}
            người thực hiện
          </span>
        }
        onSubmit={handleSubmit}
      >
        <div className="flex flex-col gap-4">
          {actionError ? <InlineErrorBanner message={actionError} /> : null}

          {isLoading ? (
            <LoadingOverlay label="Đang tải danh sách bước phê duyệt..." />
          ) : loadError ? (
            <InlineErrorBanner
              message={loadError}
              onRetry={() => {
                loadCtrlRef.current?.abort();
                const ctrl = new AbortController();
                loadCtrlRef.current = ctrl;
                void loadSteps(templatePeriodId, ctrl.signal);
              }}
            />
          ) : effectiveLevels.length === 0 ? (
            <div className="ds-empty-dropzone">
              <Users className="h-6 w-6 text-secondary opacity-70" aria-hidden="true" />
              <div className="text-sm font-semibold text-primary">
                Chưa có cấu hình bước phê duyệt cho kỳ đánh giá này
              </div>
              <p className="max-w-sm text-xs text-secondary">
                Vui lòng kiểm tra cấu hình TemplateLevel của kỳ biểu mẫu hoặc liên hệ HR để hỗ trợ.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {effectiveLevels.map((level, lvlIndex) => {
                const levelId = Number(level.id ?? 0);
                const rows = rowsByLevelId.get(levelId) ?? [];
                const conditionTone = resolveConditionTone(level.conditionStatus);
                const groupTitle = resolveConditionDisplayLabel(level);
                const stepLabel = resolveStepDisplayLabel(
                  null,
                  level.name,
                  level.stepStatus ?? level.status,
                );
                const roleLabel = resolveRoleDisplayLabel(level.role, level.roleName);
                const isRequired = Boolean(level.isRequired || level.isAllUserApproveRequired);

                return (
                  <section
                    key={levelId || `init-lvl-${lvlIndex}`}
                    className="ds-step-group"
                    aria-label={groupTitle}
                  >
                    <div className="ds-step-group-head">
                      <div className="flex min-w-0 flex-1 basis-[200px] items-center gap-3">
                        <span
                          className="ds-step-group-icon"
                          data-tone={conditionTone}
                          aria-hidden="true"
                        >
                          <UserCheck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {groupTitle ? (
                              <h3 className="truncate text-sm font-bold text-primary">
                                {groupTitle}
                              </h3>
                            ) : null}
                            {isRequired ? (
                              <span className="ds-step-requiredPill">Bắt buộc</span>
                            ) : null}
                          </div>
                          <div
                            className={`text-xs font-medium tabular-nums ${
                              rows.length === 0 && isRequired ? "text-error" : "text-secondary"
                            }`}
                          >
                            {rows.length} người được chọn
                          </div>
                        </div>
                      </div>

                      <AppButton
                        label="Thêm người thực hiện"
                        variant="primary"
                        size="sm"
                        icon={<UserPlus className="h-3.5 w-3.5" />}
                        isDisabled={isSubmitting || !levelId}
                        onClick={() => {
                          setActionError(null);
                          setAddTargetLevel(level);
                        }}
                      />
                    </div>

                    {rows.length === 0 ? (
                      <div className="ds-step-empty">
                        Chưa có người thực hiện ở bước này. Nhấn &ldquo;Thêm người thực hiện&rdquo;
                        để chọn nhân sự.
                      </div>
                    ) : (
                      <div className="ds-step-table">
                        <div className="ds-step-table-head" aria-hidden="true">
                          <span>Bước thực hiện</span>
                          <span>Vai trò</span>
                          <span>Người thực hiện</span>
                          <span className="text-right">Thao tác</span>
                        </div>
                        <ul className="divide-y divide-border/70">
                          {rows.map((row) => (
                            <li
                              key={row.rowKey}
                              className="ds-step-table-row"
                              data-pending={row.suggested ? "false" : "true"}
                            >
                              <div className="flex min-w-0 flex-col items-start gap-1">
                                {stepLabel ? (
                                  <span className="text-xs font-semibold uppercase leading-snug text-secondary">
                                    {stepLabel}
                                  </span>
                                ) : null}
                                <div className="flex flex-wrap items-center gap-1">
                                  {isRequired ? (
                                    <span className="ds-step-requiredPill">Bắt buộc</span>
                                  ) : null}
                                  {row.suggested ? (
                                    <span className="ds-step-approvedTag">Gợi ý</span>
                                  ) : (
                                    <span className="ds-step-addTag">Đã chọn</span>
                                  )}
                                </div>
                              </div>

                              <div className="min-w-0">
                                {roleLabel ? (
                                  <span className="ds-step-rolePill">{roleLabel}</span>
                                ) : null}
                              </div>

                              <div className="min-w-0">
                                <UserIdentityCell
                                  name={row.fullName}
                                  code={row.systemCode || undefined}
                                  size="sm"
                                />
                              </div>

                              <div className="flex items-center justify-end gap-1">
                                <AppIconButton
                                  label={`Đổi người thực hiện thay ${row.fullName}`}
                                  tooltip="Đổi người"
                                  icon={<RefreshCw className="h-3.5 w-3.5 text-accent" />}
                                  isDisabled={isSubmitting}
                                  onClick={() => {
                                    setActionError(null);
                                    setReplaceTarget({ row, level });
                                  }}
                                />
                                <AppIconButton
                                  label={`Xóa ${row.fullName}`}
                                  tooltip="Xóa"
                                  icon={<Trash2 className="h-4 w-4 text-error" />}
                                  isDisabled={isSubmitting}
                                  onClick={() => handleRemoveRow(row.rowKey)}
                                />
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </FormDialog>

      <StepUserSearchDialog
        isOpen={Boolean(activeDialogLevel)}
        level={activeDialogLevel}
        existingUserIds={existingUserIdsForTarget}
        selectionMode={replaceTarget ? "single" : "multiple"}
        onClose={() => {
          setAddTargetLevel(null);
          setReplaceTarget(null);
        }}
        onConfirmAdd={replaceTarget ? handleConfirmReplaceUser : handleConfirmAddUsers}
      />
    </>
  );
}
