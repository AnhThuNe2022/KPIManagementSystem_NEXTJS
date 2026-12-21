"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { InlineErrorBanner } from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import type {
  EvaluationUiBlockDto,
  KPIEvaluationDto,
  KPIEvaluationItemDto,
} from "../../types";
import {
  computeManagerTotalScore,
  computeSelfTotalScore,
  evalNumberFmt,
} from "../../utils/kpiFormScoring";

function KpiActualNumberInput({
  value,
  invalid,
  ariaLabel,
  onUpdate,
}: {
  value: number | null | undefined;
  invalid: boolean;
  ariaLabel: string;
  onUpdate: (value: number | null) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => (value == null ? "" : String(value)));

  useEffect(() => {
    if (!focused) {
      setDraft(value == null ? "" : String(value));
    }
  }, [focused, value]);

  return (
    <input
      type="number"
      min={1}
      max={100}
      step="any"
      value={focused ? draft : (value ?? "")}
      aria-invalid={invalid || undefined}
      onFocus={() => {
        setFocused(true);
        setDraft(value == null ? "" : String(value));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "") {
          onUpdate(null);
          return;
        }
        const num = Number(raw);
        if (Number.isFinite(num)) {
          onUpdate(num);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const trimmed = draft.trim();
        if (trimmed === "") {
          onUpdate(null);
          setDraft("");
          return;
        }
        const num = Number(trimmed);
        if (!Number.isFinite(num)) {
          const fallback = value == null ? null : Math.max(1, Math.min(100, value));
          onUpdate(fallback);
          setDraft(fallback == null ? "" : String(fallback));
          return;
        }
        const clamped = Math.max(1, Math.min(100, num));
        onUpdate(clamped);
        setDraft(String(clamped));
      }}
      aria-label={ariaLabel}
      className={`ds-eval-input text-right tabular-nums ${invalid ? "ds-eval-invalid" : ""}`}
    />
  );
}

export function KpiWorkSection({
  evaluation,
  reviewerNames,
  reloadKey = 0,
  editable,
  mode,
  invalidSet,
  onUpdateItem,
  onUpdateManagerItem,
}: {
  evaluation: KPIEvaluationDto;
  reviewerNames: ReadonlyMap<number, string>;
  reloadKey?: number;
  editable: boolean;
  mode: "self" | "manager";
  invalidSet: Set<string>;
  onUpdateItem: (itemId: number, actualValue: number | null) => void;
  onUpdateManagerItem: (itemId: number, managerActualValue: number | null) => void;
}) {
  const [blocks, setBlocks] = useState<EvaluationUiBlockDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const evaluationRef = useRef(evaluation);

  useEffect(() => {
    evaluationRef.current = evaluation;
  }, [evaluation]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    evaluationFormApi
      .buildRows(evaluationRef.current, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setBlocks(res);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setError(getErrorMessage(cause, "Không tải được bảng tiêu chí KPI."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [evaluation.id, reloadKey]);

  const itemById = useMemo(() => {
    const map = new Map<number, KPIEvaluationItemDto>();
    for (const item of evaluation.items ?? []) {
      map.set(item.id, item);
    }
    return map;
  }, [evaluation.items]);

  const resolveItem = (raw: KPIEvaluationItemDto | null | undefined) =>
    raw ? itemById.get(raw.id) ?? raw : null;

  const resolveManagers = (block: EvaluationUiBlockDto) =>
    (block.managers ?? []).map((mgr) =>
      mgr.name?.trim() || !mgr.userOrganizationId
        ? mgr
        : { ...mgr, name: reviewerNames.get(mgr.userOrganizationId) },
    );

  const managerColumnCount = useMemo(
    () => blocks.reduce((max, b) => Math.max(max, b.managers?.length ?? 0), 0),
    [blocks],
  );

  const employeeTotalScore = useMemo(() => computeSelfTotalScore(evaluation), [evaluation]);
  const managerTotalScore = useMemo(() => computeManagerTotalScore(evaluation), [evaluation]);

  if (loading) {
    return (
      <div
        className="flex flex-col gap-2"
        role="status"
        aria-label="Đang dựng bảng tiêu chí đánh giá"
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} width="100%" height={40} index={idx} />
        ))}
      </div>
    );
  }

  if (error) {
    return <InlineErrorBanner message={error} />;
  }

  if (blocks.length === 0) {
    return <p className="text-sm text-secondary">Chưa có chỉ tiêu đánh giá.</p>;
  }

  const gridCols =
    managerColumnCount > 0
      ? `minmax(260px, 1fr) 112px 112px repeat(${managerColumnCount}, minmax(120px, 136px))`
      : `minmax(260px, 1fr) 112px 112px`;

  const minTableWidth = 484 + managerColumnCount * 124;

  return (
    <>
      {/* Mobile stacked layout — không cần kéo ngang */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface md:hidden">
        {blocks.map((block, blockIndex) => {
          const managers = resolveManagers(block);

          return (
            <div
              key={`m-${block.groupKey || `${block.kpiGroupName}-${blockIndex}`}`}
              className={blockIndex > 0 ? "border-t border-border" : undefined}
            >
              <div className="flex items-center justify-between gap-2 bg-[var(--eval-group-bg)] px-3.5 py-2.5 text-sm text-[var(--eval-group-ink)]">
                <span className="min-w-0 flex-1 break-words font-bold text-[var(--eval-group-ink)]">
                  {block.kpiGroupName}
                </span>
                <span className="shrink-0 rounded-full border border-[var(--eval-group-border)] bg-[var(--eval-group-border)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--eval-group-ink)]">
                  {evalNumberFmt.format(Number(block.groupWeight ?? 0))}%
                </span>
              </div>

              {(block.rows ?? []).map((row, rIdx) => {
                const rowItems = (row.items ?? [])
                  .map(resolveItem)
                  .filter((i): i is KPIEvaluationItemDto => Boolean(i));
                const first = rowItems[0];
                if (!first) return null;
                const employeeItem = resolveItem(row.myself);
                const canEditEmployee =
                  Boolean(employeeItem) &&
                  editable &&
                  mode === "self" &&
                  employeeItem?.isRoleEditMyself === true;
                const employeeInvalid = employeeItem
                  ? invalidSet.has(`item:${employeeItem.id}`)
                  : false;

                return (
                  <div
                    key={`m-${block.groupKey}-${rIdx}-${first.id}`}
                    className="space-y-2.5 border-t border-border px-3 py-3 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-medium leading-snug text-primary">
                          {row.title}
                        </p>
                        {first.evaluationGuide?.trim() ? (
                          <p className="mt-1 whitespace-pre-wrap break-words text-xs text-secondary">
                            {first.evaluationGuide.trim()}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-secondary">
                        {first.weight == null
                          ? "—"
                          : `${evalNumberFmt.format(Number(first.weight))}%`}
                      </span>
                    </div>

                    <div
                      className={
                        managers.length > 0
                          ? "grid grid-cols-2 gap-2"
                          : "flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-2.5 py-2"
                      }
                    >
                      {/* NLĐ score */}
                      <div
                        tabIndex={employeeInvalid ? -1 : undefined}
                        className={
                          managers.length > 0
                            ? `flex min-w-0 flex-col gap-1 rounded-lg border border-border p-2 ${
                                employeeInvalid ? "ds-eval-cell-invalid" : ""
                              }`
                            : `flex w-full items-center justify-between gap-3 ${
                                employeeInvalid ? "ds-eval-cell-invalid rounded-md p-1" : ""
                              }`
                        }
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-secondary">
                          NLĐ
                        </span>
                        <div className={managers.length > 0 ? "w-full" : "w-28 shrink-0"}>
                          {canEditEmployee && employeeItem ? (
                            <KpiActualNumberInput
                              value={employeeItem.actualValue}
                              invalid={employeeInvalid}
                              ariaLabel={`Thực tế nhân viên: ${employeeItem.kpiIndicatorName ?? row.title}`}
                              onUpdate={(value) => onUpdateItem(employeeItem.id, value)}
                            />
                          ) : (
                            <div className="text-right font-semibold tabular-nums text-primary">
                              {employeeItem?.actualValue != null
                                ? evalNumberFmt.format(employeeItem.actualValue)
                                : "—"}
                            </div>
                          )}
                        </div>
                        {employeeInvalid ? (
                          <span className="text-xs text-error">Vui lòng nhập điểm.</span>
                        ) : null}
                      </div>

                      {/* Manager scores */}
                      {managers.map((mgr, mIdx) => {
                        const managerItem = rowItems.find(
                          (item) => item.userOrganizationId === mgr.userOrganizationId,
                        );
                        const canEditMgr =
                          Boolean(managerItem) &&
                          editable &&
                          mode === "manager" &&
                          managerItem?.isRoleEdit === true;
                        const mgrInvalid = managerItem
                          ? invalidSet.has(`manager-item:${managerItem.id}`)
                          : false;

                        return (
                          <div
                            key={`m-mgr-${mgr.userOrganizationId ?? mIdx}-${mIdx}`}
                            tabIndex={mgrInvalid ? -1 : undefined}
                            className={`flex min-w-0 flex-col gap-1 rounded-lg border border-border p-2 ${
                              mgrInvalid ? "ds-eval-cell-invalid" : ""
                            }`}
                          >
                            <span
                              className="truncate text-[11px] font-semibold text-accent"
                              title={mgr.name || undefined}
                            >
                              {mgr.name || "Quản lý"}
                            </span>
                            {canEditMgr && managerItem ? (
                              <KpiActualNumberInput
                                value={managerItem.managerActualValue}
                                invalid={mgrInvalid}
                                ariaLabel={`Giá trị ${mgr.name || "quản lý"}: ${row.title}`}
                                onUpdate={(value) => onUpdateManagerItem(managerItem.id, value)}
                              />
                            ) : (
                              <div className="text-right font-semibold tabular-nums text-primary">
                                {managerItem?.managerActualValue != null
                                  ? evalNumberFmt.format(managerItem.managerActualValue)
                                  : "—"}
                              </div>
                            )}
                            {mgrInvalid ? (
                              <span className="text-xs text-error">Vui lòng nhập điểm.</span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] px-3.5 py-3 text-sm font-bold">
          <span className="text-primary">Tổng điểm</span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span className="text-[var(--eval-section-title)]">
              <span className="text-xs font-semibold text-secondary">NLĐ: </span>
              {evalNumberFmt.format(employeeTotalScore)}
            </span>
            {managerColumnCount > 0 ? (
              <span className="text-[var(--eval-section-title)]">
                <span className="text-xs font-semibold text-secondary">QL: </span>
                {evalNumberFmt.format(managerTotalScore)}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Desktop matrix table */}
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface md:block">
        <div
          role="table"
          aria-label="Bảng đánh giá tiêu chí KPI"
          className="text-sm"
          style={{ minWidth: `${Math.max(560, minTableWidth)}px` }}
        >
        {/* Header */}
        <div role="rowgroup">
          <div
            role="row"
            className="grid items-stretch border-b-2 border-[var(--eval-field-border)] bg-[var(--eval-table-head-bg)] text-xs font-bold uppercase tracking-wide text-primary"
            style={{ gridTemplateColumns: gridCols }}
          >
            <div role="columnheader" className="px-4 py-3 text-left">
              Tiêu chí đánh giá
            </div>
            <div role="columnheader" className="px-3 py-3 text-right">
              Trọng số
            </div>
            <div role="columnheader" className="border-l border-border px-3 py-3 text-right">
              NLĐ
            </div>
            {managerColumnCount > 0 ? (
              <div
                role="columnheader"
                className="border-l border-border px-3 py-3 text-center text-[var(--eval-section-title)]"
                style={{ gridColumn: `span ${managerColumnCount} / span ${managerColumnCount}` }}
              >
                Quản lý
              </div>
            ) : null}
          </div>
        </div>

        {/* Blocks */}
        <div role="rowgroup">
          {blocks.map((block, blockIndex) => {
            const managers = resolveManagers(block);
            const padCount = Math.max(0, managerColumnCount - managers.length);

            return (
              <React.Fragment key={block.groupKey || `${block.kpiGroupName}-${blockIndex}`}>
                {/* Group header row */}
                <div
                  role="row"
                  className="grid items-stretch border-t border-[var(--eval-group-border)] bg-[var(--eval-group-bg)] text-[var(--eval-group-ink)]"
                  style={{ gridTemplateColumns: gridCols }}
                >
                  <div role="cell" className="flex items-center px-4 py-3 font-bold text-[var(--eval-group-ink)]">
                    {block.kpiGroupName}
                  </div>
                  <div
                    role="cell"
                    className="flex items-center justify-end px-3 py-3 text-right font-bold tabular-nums text-[var(--eval-group-ink)]"
                  >
                    {evalNumberFmt.format(Number(block.groupWeight ?? 0))}%
                  </div>
                  <div role="cell" className="border-l border-[var(--eval-group-border)]" />
                  {managers.map((mgr, mIdx) => (
                    <div
                      key={`${mgr.userOrganizationId ?? mIdx}-${mIdx}`}
                      role="cell"
                      className={`flex items-center justify-center px-3 py-2.5 text-center text-xs font-semibold leading-snug text-[var(--eval-group-ink)] sm:text-sm ${
                        mIdx === 0 ? "border-l border-[var(--eval-group-border)]" : ""
                      }`}
                      title={mgr.name || undefined}
                    >
                      <span className="break-words">{mgr.name || ""}</span>
                    </div>
                  ))}
                  {Array.from({ length: padCount }).map((_, pIdx) => (
                    <div
                      key={`pad-${pIdx}`}
                      role="cell"
                      className={
                        managers.length === 0 && pIdx === 0
                          ? "border-l border-[var(--eval-group-border)]"
                          : ""
                      }
                    />
                  ))}
                </div>

                {/* Criteria rows */}
                {(block.rows ?? []).map((row, rIdx) => {
                  const rowItems = (row.items ?? [])
                    .map(resolveItem)
                    .filter((i): i is KPIEvaluationItemDto => Boolean(i));
                  const first = rowItems[0];
                  if (!first) return null;
                  const employeeItem = resolveItem(row.myself);
                  const canEditEmployee =
                    Boolean(employeeItem) &&
                    editable &&
                    mode === "self" &&
                    employeeItem?.isRoleEditMyself === true;
                  const employeeInvalid = employeeItem
                    ? invalidSet.has(`item:${employeeItem.id}`)
                    : false;

                  return (
                    <div
                      key={`${block.groupKey}-${rIdx}-${first.id}`}
                      role="row"
                      className="grid items-stretch border-t border-border transition-colors hover:bg-[var(--shell-hover-wash)]"
                      style={{ gridTemplateColumns: gridCols }}
                    >
                      <div role="cell" className="px-4 py-3">
                        <span className="font-medium text-primary">- {row.title}</span>
                        {first.evaluationGuide?.trim() ? (
                          <p className="mt-1 whitespace-pre-wrap text-xs text-secondary">
                            {first.evaluationGuide.trim()}
                          </p>
                        ) : null}
                      </div>

                      <div
                        role="cell"
                        className="flex items-center justify-end px-3 py-3 text-right font-semibold tabular-nums text-primary"
                      >
                        {first.weight == null
                          ? "—"
                          : `${evalNumberFmt.format(Number(first.weight))}%`}
                      </div>

                      {/* NLĐ score cell */}
                      <div
                        role="cell"
                        tabIndex={employeeInvalid ? -1 : undefined}
                        className={`flex flex-col justify-center border-l border-border px-3 py-3 text-right tabular-nums ${
                          employeeInvalid ? "ds-eval-cell-invalid" : ""
                        }`}
                      >
                        {canEditEmployee && employeeItem ? (
                          <KpiActualNumberInput
                            value={employeeItem.actualValue}
                            invalid={employeeInvalid}
                            ariaLabel={`Thực tế nhân viên: ${employeeItem.kpiIndicatorName ?? row.title}`}
                            onUpdate={(value) => onUpdateItem(employeeItem.id, value)}
                          />
                        ) : (
                          <span className="font-semibold text-primary">
                            {employeeItem?.actualValue != null
                              ? evalNumberFmt.format(employeeItem.actualValue)
                              : ""}
                          </span>
                        )}
                        {employeeInvalid ? (
                          <span className="mt-1 block text-xs text-error">
                            Vui lòng nhập giá trị thực tế.
                          </span>
                        ) : null}
                      </div>

                      {/* Manager score cells */}
                      {managers.map((mgr, mIdx) => {
                        const managerItem = rowItems.find(
                          (item) => item.userOrganizationId === mgr.userOrganizationId,
                        );
                        const canEditMgr =
                          Boolean(managerItem) &&
                          editable &&
                          mode === "manager" &&
                          managerItem?.isRoleEdit === true;
                        const mgrInvalid = managerItem
                          ? invalidSet.has(`manager-item:${managerItem.id}`)
                          : false;

                        return (
                          <div
                            key={`${mgr.userOrganizationId ?? mIdx}-${mIdx}`}
                            role="cell"
                            tabIndex={mgrInvalid ? -1 : undefined}
                            className={`flex flex-col justify-center border-l border-border px-3 py-3 text-right tabular-nums ${
                              mgrInvalid ? "ds-eval-cell-invalid" : ""
                            }`}
                          >
                            {canEditMgr && managerItem ? (
                              <KpiActualNumberInput
                                value={managerItem.managerActualValue}
                                invalid={mgrInvalid}
                                ariaLabel={`Giá trị ${mgr.name || "quản lý"}: ${row.title}`}
                                onUpdate={(value) => onUpdateManagerItem(managerItem.id, value)}
                              />
                            ) : (
                              <span className="font-semibold text-primary">
                                {managerItem?.managerActualValue != null
                                  ? evalNumberFmt.format(managerItem.managerActualValue)
                                  : ""}
                              </span>
                            )}
                            {mgrInvalid ? (
                              <span className="mt-1 block text-xs text-error">
                                Vui lòng nhập giá trị thực tế.
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                      {Array.from({ length: padCount }).map((_, pIdx) => (
                        <div
                          key={`rpad-${pIdx}`}
                          role="cell"
                          className="border-l border-border px-3 py-3"
                        />
                      ))}
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}

          {/* Footer Total Row */}
          <div
            role="row"
            className="grid items-stretch border-t-2 border-[var(--eval-field-border)] bg-[var(--eval-total-bg)] font-bold"
            style={{ gridTemplateColumns: gridCols }}
          >
            <div role="cell" className="px-4 py-3 text-primary">
              Tổng điểm:
            </div>
            <div role="cell" />
            <div
              role="cell"
              className="flex items-center justify-end border-l border-border px-3 py-3 text-right text-base font-bold tabular-nums text-[var(--eval-section-title)]"
            >
              {evalNumberFmt.format(employeeTotalScore)}
            </div>
            {Array.from({ length: managerColumnCount }).map((_, idx) => (
              <div
                key={`mgr-total-${idx}`}
                role="cell"
                className="flex items-center justify-end border-l border-border px-3 py-3 text-right text-base font-bold tabular-nums text-[var(--eval-section-title)]"
              >
                {idx === managerColumnCount - 1 ? evalNumberFmt.format(managerTotalScore) : ""}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
