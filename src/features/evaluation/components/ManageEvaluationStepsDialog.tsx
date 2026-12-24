"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  Info,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
import {
  AppButton,
  AppIconButton,
  FormDialog,
  InlineErrorBanner,
  LoadingOverlay,
  UserIdentityCell,
  useAppToast,
} from "@/components/ds";
import {
  resolveEvaluationStatus,
  splitEvaluationStatuses,
} from "@/design-system/registries";
import { ApiRequestError, getErrorMessage, isAbortError } from "@/lib/http/request";
import { generalHrEvaluationApi } from "../services/generalHrEvaluationApi";
import type {
  EvaluationStepAssignmentDto,
  GeneralHrEvaluationDto,
  StepSearchUserOption,
  TemplateStatusOption,
} from "../types";
import {
  resolveConditionDisplayLabel,
  resolveConditionTone,
  resolveEvaluationTone,
  resolveRoleDisplayLabel,
  resolveStepDisplayLabel,
  STEP_ADD_TAG_CLASS,
  STEP_APPROVED_TAG_CLASS,
  STEP_DEL_TAG_CLASS,
  STEP_GROUP_CARD_CLASS,
  STEP_GROUP_HEAD_CLASS,
  STEP_REQUIRED_PILL_CLASS,
  STEP_ROLE_PILL_CLASS,
  STEP_TABLE_HEAD_CLASS,
  STEP_TABLE_ROW_CLASS,
  STEP_TONE_VARS,
} from "../utils/evaluationStepLabels";
import { StepStatusPill, StepUserSearchDialog } from "./StepUserSearchDialog";

interface PendingAddedStep {
  tempKey: string;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
  fullName: string;
  userName: string | null;
  systemCode: string | null;
  jobTitle: string | null;
  departmentName: string | null;
}

interface PendingUpdatedStep {
  stepId: number;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
  fullName: string;
  userName: string | null;
  systemCode: string | null;
}

interface DisplayStepRow {
  rowKey: string;
  source: "server" | "pending" | "updated";
  stepId: number | null;
  tempKey: string | null;
  templateLevelId: number;
  userId: string;
  userOrganizationId: number;
  fullName: string;
  userName: string | null;
  systemCode: string | null;
  stepLabel: string;
  roleLabel: string;
  isRequired: boolean;
  isApprove: boolean;
}

export function ManageEvaluationStepsDialog({
  evaluation,
  onClose,
  onSuccess,
}: {
  evaluation: GeneralHrEvaluationDto | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const showToast = useAppToast();

  const [levels, setLevels] = useState<TemplateStatusOption[]>([]);
  const [serverSteps, setServerSteps] = useState<EvaluationStepAssignmentDto[]>([]);
  const [generatedSteps, setGeneratedSteps] = useState<EvaluationStepAssignmentDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Staged local edits (applied only when clicking "Lưu")
  const [pendingAdds, setPendingAdds] = useState<PendingAddedStep[]>([]);
  const [pendingUpdates, setPendingUpdates] = useState<Map<number, PendingUpdatedStep>>(new Map());
  const [deletedStepIds, setDeletedStepIds] = useState<Set<number>>(new Set());
  const [addTargetLevel, setAddTargetLevel] = useState<TemplateStatusOption | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<{
    row: DisplayStepRow;
    level: TemplateStatusOption;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async (target: GeneralHrEvaluationDto, signal: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [levelRes, stepRes] = await Promise.allSettled([
        generalHrEvaluationApi.getTemplateLevels(
          {
            templatePeriodId: target.evalPeriodTemplateId,
            templateId: target.templateId,
          },
          signal,
        ),
        generalHrEvaluationApi.getStepsByEvaluation(target.id, signal),
      ]);
      if (signal.aborted) return;

      if (stepRes.status === "rejected" && !isAbortError(stepRes.reason)) {
        throw stepRes.reason;
      }

      const levelList = levelRes.status === "fulfilled" ? levelRes.value : [];
      const stepList = stepRes.status === "fulfilled" ? stepRes.value : [];

      let genList: EvaluationStepAssignmentDto[] = [];
      if (stepList.length === 0 && target.templateId && target.templateId > 0) {
        try {
          genList = await generalHrEvaluationApi.generateEvaluationSteps(
            { templateId: target.templateId },
            signal,
          );
        } catch (err) {
          if (!(err instanceof ApiRequestError && err.status === 404 && err.code === "NOT_FOUND")) {
            throw err;
          }
        }
      }
      if (signal.aborted) return;

      const sortedLevels = [...levelList].sort((a, b) => {
        const la = a.level ?? Number.MAX_SAFE_INTEGER;
        const lb = b.level ?? Number.MAX_SAFE_INTEGER;
        return la - lb;
      });
      setLevels(sortedLevels);
      setServerSteps(stepList);
      setGeneratedSteps(genList);
    } catch (err) {
      if (!isAbortError(err) && !signal.aborted) {
        setLoadError(getErrorMessage(err, "Không thể tải danh sách người đánh giá."));
      }
    } finally {
      if (!signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!evaluation) return;
    setLevels([]);
    setServerSteps([]);
    setGeneratedSteps([]);
    setPendingAdds([]);
    setPendingUpdates(new Map());
    setDeletedStepIds(new Set());
    setAddTargetLevel(null);
    setReplaceTarget(null);
    setActionError(null);

    const ctrl = new AbortController();
    void loadData(evaluation, ctrl.signal);
    return () => ctrl.abort();
  }, [evaluation, loadData]);

  // Chỉ lấy những cấp duyệt có dữ liệu người thực hiện trả về từ API by-evaluation/{id} (hoặc generate-evaluation-steps nếu chưa có step nào)
  const effectiveLevels = useMemo<TemplateStatusOption[]>(() => {
    const sourceSteps = serverSteps.length > 0 ? serverSteps : generatedSteps;
    const serverLevelIds = new Set(
      sourceSteps
        .map((step) => step.templateLevelId)
        .filter((id) => Number.isFinite(id) && id > 0),
    );
    const seenLevelIds = new Set<number>();
    const activeLevels = levels.filter((lvl) => {
      const id = Number(lvl.id ?? 0);
      if (!Number.isFinite(id) || id <= 0 || seenLevelIds.has(id) || !serverLevelIds.has(id)) {
        return false;
      }
      seenLevelIds.add(id);
      return true;
    });
    const knownIds = new Set(activeLevels.map((lvl) => Number(lvl.id)));
    const extras = new Map<number, TemplateStatusOption>();
    for (const step of sourceSteps) {
      if (step.templateLevelId > 0 && !knownIds.has(step.templateLevelId) && !extras.has(step.templateLevelId)) {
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
    return [...activeLevels, ...extras.values()];
  }, [generatedSteps, levels, serverSteps]);

  const rowsByLevelId = useMemo(() => {
    const map = new Map<number, DisplayStepRow[]>();
    for (const lvl of effectiveLevels) {
      const lvlId = Number(lvl.id ?? 0);
      if (lvlId > 0 && !map.has(lvlId)) map.set(lvlId, []);
    }

    const levelById = new Map<number, TemplateStatusOption>();
    for (const lvl of effectiveLevels) {
      const lvlId = Number(lvl.id ?? 0);
      if (lvlId > 0) levelById.set(lvlId, lvl);
    }

    for (const step of serverSteps) {
      if (step.stepId > 0 && deletedStepIds.has(step.stepId)) continue;
      const lvl = levelById.get(step.templateLevelId);
      const updated = step.stepId > 0 ? pendingUpdates.get(step.stepId) : undefined;
      if (!updated && !step.userId.trim()) continue;
      const list = map.get(step.templateLevelId) ?? [];
      list.push({
        rowKey: `server-${step.stepId || `${step.templateLevelId}-${step.userId}`}`,
        source: updated ? "updated" : "server",
        stepId: step.stepId,
        tempKey: null,
        templateLevelId: step.templateLevelId,
        userId: updated ? updated.userId : step.userId,
        userOrganizationId: updated ? updated.userOrganizationId : (step.userOrganizationId ?? 0),
        fullName: updated ? updated.fullName : (step.fullName || step.userName || step.userId),
        userName: updated ? updated.userName : step.userName,
        systemCode: updated ? updated.systemCode : step.systemCode,
        stepLabel: resolveStepDisplayLabel(
          step.statusName,
          lvl?.name,
          lvl?.stepStatus ?? step.status,
        ),
        roleLabel: resolveRoleDisplayLabel(step.role ?? lvl?.role, step.roleName ?? lvl?.roleName),
        isRequired: Boolean(
          step.isRequired || lvl?.isRequired || lvl?.isAllUserApproveRequired,
        ),
        isApprove: step.isApprove,
      });
      map.set(step.templateLevelId, list);
    }

    for (const added of pendingAdds) {
      const lvl = levelById.get(added.templateLevelId);
      const list = map.get(added.templateLevelId) ?? [];
      list.push({
        rowKey: `pending-${added.tempKey}`,
        source: "pending",
        stepId: null,
        tempKey: added.tempKey,
        templateLevelId: added.templateLevelId,
        userId: added.userId,
        userOrganizationId: added.userOrganizationId,
        fullName: added.fullName,
        userName: added.userName,
        systemCode: added.systemCode,
        stepLabel: resolveStepDisplayLabel(null, lvl?.name, lvl?.stepStatus ?? lvl?.status),
        roleLabel: resolveRoleDisplayLabel(lvl?.role, lvl?.roleName),
        isRequired: Boolean(lvl?.isRequired ?? lvl?.isAllUserApproveRequired ?? true),
        isApprove: false,
      });
      map.set(added.templateLevelId, list);
    }

    return map;
  }, [deletedStepIds, effectiveLevels, pendingAdds, pendingUpdates, serverSteps]);

  const activeDialogLevel = replaceTarget ? replaceTarget.level : addTargetLevel;

  const addTargetExistingKeys = useMemo(() => {
    if (!activeDialogLevel) return new Set<string>();
    const levelId = Number(activeDialogLevel.id ?? 0);
    const rows = rowsByLevelId.get(levelId) ?? [];
    return new Set(
      rows
        .filter((r) => !replaceTarget || r.rowKey !== replaceTarget.row.rowKey)
        .map((r) => `${r.userId.trim()}-${r.userOrganizationId}`)
        .filter(Boolean),
    );
  }, [activeDialogLevel, replaceTarget, rowsByLevelId]);

  const handleConfirmReplaceUser = (users: StepSearchUserOption[]) => {
    if (!replaceTarget || users.length === 0) {
      setReplaceTarget(null);
      return;
    }
    const candidate = users[0];
    const uid = candidate.userId.trim();
    const { row } = replaceTarget;
    if (!uid || !row.stepId || row.stepId <= 0) {
      setReplaceTarget(null);
      return;
    }

    const original = serverSteps.find((s) => s.stepId === row.stepId);
    setPendingUpdates((prev) => {
      const next = new Map(prev);
      if (
        original &&
        original.userId.trim() === uid &&
        (original.userOrganizationId ?? 0) === candidate.userOrganizationId
      ) {
        next.delete(row.stepId as number);
      } else {
        next.set(row.stepId as number, {
          stepId: row.stepId as number,
          templateLevelId: row.templateLevelId,
          userId: uid,
          userOrganizationId: candidate.userOrganizationId,
          fullName: candidate.fullName,
          userName: candidate.userName,
          systemCode: candidate.systemCode,
        });
      }
      return next;
    });
    setActionError(null);
    setReplaceTarget(null);
  };

  const handleConfirmAddUsers = (users: StepSearchUserOption[]) => {
    if (!addTargetLevel) return;
    const templateLevelId = Number(addTargetLevel.id ?? 0);
    if (!templateLevelId) return;

    const currentRows = rowsByLevelId.get(templateLevelId) ?? [];
    const activeSet = new Set(
      currentRows.map((r) => `${r.userId.trim()}-${r.userOrganizationId}`),
    );
    const duplicateNames: string[] = [];

    const nextAdds: PendingAddedStep[] = [];
    const nextDeleted = new Set(deletedStepIds);

    for (const user of users) {
      const uid = user.userId.trim();
      if (!uid) continue;
      const key = `${uid}-${user.userOrganizationId}`;

      if (activeSet.has(key)) {
        duplicateNames.push(user.fullName);
        continue;
      }

      // If this user was just staged for deletion in the same level, restore instead of delete+add
      const deletedServerMatch = serverSteps.find(
        (s) =>
          s.templateLevelId === templateLevelId &&
          s.userId.trim() === uid &&
          s.stepId > 0 &&
          nextDeleted.has(s.stepId) &&
          (s.userOrganizationId ?? 0) === user.userOrganizationId,
      );
      if (deletedServerMatch) {
        nextDeleted.delete(deletedServerMatch.stepId);
        activeSet.add(key);
        continue;
      }

      activeSet.add(key);
      nextAdds.push({
        tempKey: `${templateLevelId}-${key}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        templateLevelId,
        userId: uid,
        userOrganizationId: user.userOrganizationId,
        fullName: user.fullName,
        userName: user.userName,
        systemCode: user.systemCode,
        jobTitle: user.jobTitle,
        departmentName: user.departmentName,
      });
    }

    if (duplicateNames.length > 0) {
      const msg = `Người dùng ${duplicateNames.join(", ")} đã có trong bước này.`;
      setActionError(msg);
      showToast("warning", msg);
    } else {
      setActionError(null);
    }

    setDeletedStepIds(nextDeleted);
    if (nextAdds.length > 0) {
      setPendingAdds((prev) => [...prev, ...nextAdds]);
    }
    setAddTargetLevel(null);
  };

  const handleRemoveRow = (row: DisplayStepRow) => {
    setActionError(null);
    if (row.source === "pending" && row.tempKey) {
      setPendingAdds((prev) => prev.filter((item) => item.tempKey !== row.tempKey));
      return;
    }
    if ((row.source === "server" || row.source === "updated") && row.stepId && row.stepId > 0) {
      const stepId = row.stepId;
      setPendingUpdates((prev) => {
        if (!prev.has(stepId)) return prev;
        const next = new Map(prev);
        next.delete(stepId);
        return next;
      });
      setDeletedStepIds((prev) => {
        const next = new Set(prev);
        next.add(stepId);
        return next;
      });
    }
  };

  const handleResetLocalChanges = () => {
    setPendingAdds([]);
    setPendingUpdates(new Map());
    setDeletedStepIds(new Set());
    setActionError(null);
  };

  const isDirty = pendingAdds.length > 0 || pendingUpdates.size > 0 || deletedStepIds.size > 0;

  const handleSave = async () => {
    if (!evaluation || !isDirty || isSaving) return;
    setIsSaving(true);
    setActionError(null);

    const payload = {
      evaluationId: evaluation.id,
      add: pendingAdds.map((item) => ({
        templateLevelId: item.templateLevelId,
        userId: item.userId,
        userOrganizationId: item.userOrganizationId,
      })),
      update: Array.from(pendingUpdates.values()).map((item) => ({
        stepId: item.stepId,
        templateLevelId: item.templateLevelId,
        userId: item.userId,
        userOrganizationId: item.userOrganizationId,
      })),
      delete: Array.from(deletedStepIds).map((stepId) => ({ stepId })),
    };

    try {
      await generalHrEvaluationApi.manageSteps(payload);
      showToast("success", "Đã cập nhật người đánh giá thành công.");
      onSuccess();
      onClose();
    } catch (err) {
      const message = getErrorMessage(err, "Không thể lưu danh sách người đánh giá.");
      setActionError(message);
      showToast("error", message);
    } finally {
      setIsSaving(false);
    }
  };

  const evaluationStatusParts = useMemo(
    () => (evaluation ? splitEvaluationStatuses(evaluation.status) : []),
    [evaluation],
  );

  return (
    <>
      <FormDialog
        isOpen={Boolean(evaluation)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        width={920}
        title={
          <div className="flex items-center gap-2.5">
            <span className="ds-section-icon" data-tone="blue" aria-hidden="true">
              <UserCog className="h-4 w-4" />
            </span>
            <span>Quản lý người đánh giá</span>
          </div>
        }
        cancelLabel="Đóng"
        submitLabel="Lưu"
        isDirty={isDirty}
        isSubmitting={isSaving}
        submitDisabled={isLoading || Boolean(loadError) || !isDirty}
        extraFooter={
          isDirty ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {pendingAdds.length > 0 ? (
                <span className={STEP_ADD_TAG_CLASS}>+{pendingAdds.length} thêm mới</span>
              ) : null}
              {pendingUpdates.size > 0 ? (
                <span className={STEP_ADD_TAG_CLASS}>~{pendingUpdates.size} đổi người</span>
              ) : null}
              {deletedStepIds.size > 0 ? (
                <span className={STEP_DEL_TAG_CLASS}>-{deletedStepIds.size} sẽ xóa</span>
              ) : null}
              <AppButton
                label="Khôi phục"
                variant="ghost"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                isDisabled={isSaving}
                onClick={handleResetLocalChanges}
              />
            </div>
          ) : (
            <span className="text-xs text-secondary">
              Thay đổi chỉ được lưu sau khi bấm nút Lưu.
            </span>
          )
        }
        onSubmit={handleSave}
      >
        {evaluation ? (
          <div className="flex flex-col gap-4">
            {/* Summary Context Card */}
            <div className="ds-form-section flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-secondary">Bản đánh giá</div>
                {evaluation.templateName?.trim() ? (
                  <div className="mt-0.5 text-base font-extrabold uppercase tracking-tight text-primary">
                    {evaluation.templateName.trim()}
                  </div>
                ) : null}
                {evaluation.period?.trim() ? (
                  <div className="mt-0.5 text-sm font-semibold text-error">
                    {evaluation.period.trim()}
                  </div>
                ) : null}
                <div className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-secondary">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Evaluation #{evaluation.id}</span>
                  {evaluation.templateId ? <span>· Template #{evaluation.templateId}</span> : null}
                  {evaluation.evalPeriodTemplateId ? (
                    <span>· Kỳ mẫu #{evaluation.evalPeriodTemplateId}</span>
                  ) : null}
                </div>
              </div>

              {evaluation.name?.trim() ||
              evaluation.systemCode?.trim() ||
              evaluation.companyCode?.trim() ||
              evaluation.departmentName?.trim() ||
              evaluationStatusParts.length > 0 ? (
                <div className="flex flex-col items-start gap-1.5 sm:items-end sm:text-right">
                  {evaluation.name?.trim() ? (
                    <div className="text-sm font-bold text-primary">{evaluation.name.trim()}</div>
                  ) : null}
                  {evaluation.systemCode?.trim() || evaluation.companyCode?.trim() ? (
                    <div className="text-xs tabular-nums text-secondary">
                      {[evaluation.systemCode?.trim(), evaluation.companyCode?.trim()]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  ) : null}
                  {evaluation.departmentName?.trim() ? (
                    <div className="text-xs text-secondary">{evaluation.departmentName.trim()}</div>
                  ) : null}
                  {evaluationStatusParts.length > 0 ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:justify-end">
                      {evaluationStatusParts.map((part, idx) => (
                        <StepStatusPill
                          key={`${part}-${idx}`}
                          label={resolveEvaluationStatus(part).label}
                          tone={resolveEvaluationTone(part)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {actionError ? <InlineErrorBanner message={actionError} /> : null}

            {isLoading ? (
              <LoadingOverlay label="Đang tải danh sách bước và người đánh giá..." />
            ) : loadError ? (
              <InlineErrorBanner message={loadError} />
            ) : effectiveLevels.length === 0 ? (
              <div role="status" className="flex items-center gap-3 rounded-md bg-blue-subtle p-4 text-sm text-blue-vivid">
                <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
                Không còn Step nào chưa được duyệt.
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                {effectiveLevels.map((level, lvlIndex) => {
                  const levelId = Number(level.id ?? 0);
                  const rows = rowsByLevelId.get(levelId) ?? [];
                  const conditionTone = resolveConditionTone(level.conditionStatus);
                  const groupTitle = resolveConditionDisplayLabel(level);

                  return (
                    <section
                      key={levelId || `lvl-${lvlIndex}`}
                      className={STEP_GROUP_CARD_CLASS}
                      aria-label={groupTitle}
                    >
                      <div className={STEP_GROUP_HEAD_CLASS}>
                        <div className="flex min-w-0 flex-1 basis-[200px] items-center gap-3">
                          <span
                            className={`inline-grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border ${STEP_TONE_VARS[conditionTone]}`}
                            aria-hidden="true"
                          >
                            <UserCheck className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            {groupTitle ? (
                              <h3 className="truncate text-sm font-bold text-primary">
                                {groupTitle}
                              </h3>
                            ) : null}
                            <div
                              className={`text-xs font-medium tabular-nums ${
                                rows.length === 0 ? "text-error" : "text-secondary"
                              }`}
                            >
                              {rows.length} người được gán
                            </div>
                          </div>
                        </div>

                        <AppButton
                          label="Thêm người thực hiện"
                          variant="primary"
                          size="sm"
                          icon={<UserPlus className="h-3.5 w-3.5" />}
                          isDisabled={isSaving || !levelId}
                          onClick={() => {
                            setActionError(null);
                            setAddTargetLevel(level);
                          }}
                        />
                      </div>

                      {rows.length === 0 ? (
                        <div className="px-4 py-3.5 text-[13px] text-secondary">
                          Chưa có người thực hiện ở bước này. Nhấn &ldquo;Thêm người thực hiện&rdquo;
                          để chọn nhân sự.
                        </div>
                      ) : (
                        <div>
                          <div className={STEP_TABLE_HEAD_CLASS} aria-hidden="true">
                            <span>Bước thực hiện</span>
                            <span>Vai trò</span>
                            <span>Người thực hiện</span>
                            <span className="text-right">Thao tác</span>
                          </div>
                          <ul className="divide-y divide-border/70">
                            {rows.map((row) => (
                              <li
                                key={row.rowKey}
                                className={STEP_TABLE_ROW_CLASS}
                                data-pending={
                                  row.source === "pending" || row.source === "updated"
                                    ? "true"
                                    : "false"
                                }
                              >
                                <div className="flex flex-col items-start gap-1 min-w-0">
                                  {row.stepLabel ? (
                                    <span className="text-xs font-semibold uppercase leading-snug text-secondary">
                                      {row.stepLabel}
                                    </span>
                                  ) : null}
                                  {row.isRequired ||
                                  row.source === "pending" ||
                                  row.source === "updated" ||
                                  row.isApprove ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {row.isRequired ? (
                                        <span className={STEP_REQUIRED_PILL_CLASS}>Bắt buộc</span>
                                      ) : null}
                                      {row.source === "pending" ? (
                                        <span className={STEP_ADD_TAG_CLASS}>Mới thêm</span>
                                      ) : null}
                                      {row.source === "updated" ? (
                                        <span className={STEP_ADD_TAG_CLASS}>Đã đổi</span>
                                      ) : null}
                                      {row.isApprove ? (
                                        <span className={STEP_APPROVED_TAG_CLASS}>Đã duyệt</span>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>

                                <div className="min-w-0">
                                  {row.roleLabel ? (
                                    <span className={STEP_ROLE_PILL_CLASS}>{row.roleLabel}</span>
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
                                  {(row.source === "server" || row.source === "updated") &&
                                  row.stepId &&
                                  row.stepId > 0 ? (
                                    <AppIconButton
                                      label={`Đổi người thực hiện thay ${row.fullName}`}
                                      tooltip="Đổi người"
                                      icon={<RefreshCw className="h-3.5 w-3.5 text-accent" />}
                                      isDisabled={isSaving}
                                      onClick={() => {
                                        setActionError(null);
                                        setReplaceTarget({ row, level });
                                      }}
                                    />
                                  ) : null}
                                  <AppIconButton
                                    label={`Xóa ${row.fullName}`}
                                    tooltip="Xóa"
                                    icon={<Trash2 className="h-4 w-4 text-error" />}
                                    isDisabled={isSaving}
                                    onClick={() => handleRemoveRow(row)}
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
        ) : null}
      </FormDialog>

      <StepUserSearchDialog
        isOpen={Boolean(activeDialogLevel)}
        level={activeDialogLevel}
        existingKeys={addTargetExistingKeys}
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
