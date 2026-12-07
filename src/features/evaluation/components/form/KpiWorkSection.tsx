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

function applyActualInputChange(
  raw: string,
  onUpdate: (value: number | null) => void,
) {
  if (raw === "") {
    onUpdate(null);
    return;
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) return;
  onUpdate(Math.max(0, Math.min(100, num)));
}

function clampActualInputBlur(
  value: number | null | undefined,
  onUpdate: (value: number | null) => void,
) {
  if (value == null || !Number.isFinite(value)) return;
  const clamped = Math.max(1, Math.min(100, value));
  if (clamped !== value) onUpdate(clamped);
}

export function KpiWorkSection({
  evaluation,
  reloadKey = 0,
  editable,
  mode,
  invalidSet,
  onUpdateItem,
  onUpdateManagerItem,
}: {
  evaluation: KPIEvaluationDto;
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

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <div role="table" aria-label="Bảng đánh giá tiêu chí KPI" className="min-w-[560px] text-sm">
        {/* Header */}
        <div role="rowgroup">
          <div
            role="row"
            className="ds-eval-matrix-head grid items-stretch border-b border-border text-xs font-semibold uppercase tracking-wide"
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
                className="border-l border-border px-3 py-3 text-center text-accent"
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
            const managers = block.managers ?? [];
            const padCount = Math.max(0, managerColumnCount - managers.length);

            return (
              <React.Fragment key={block.groupKey || `${block.kpiGroupName}-${blockIndex}`}>
                {/* Group header row */}
                <div
                  role="row"
                  className="ds-eval-group-row grid items-stretch border-t border-border"
                  style={{ gridTemplateColumns: gridCols }}
                >
                  <div role="cell" className="px-4 py-2.5 font-bold text-primary">
                    {block.kpiGroupName}
                  </div>
                  <div
                    role="cell"
                    className="flex items-center justify-end px-3 py-2.5 text-right font-bold tabular-nums text-primary"
                  >
                    {evalNumberFmt.format(Number(block.groupWeight ?? 0))}%
                  </div>
                  <div role="cell" className="border-l border-border" />
                  {managers.map((mgr, mIdx) => (
                    <div
                      key={`${mgr.userOrganizationId ?? mIdx}-${mIdx}`}
                      role="cell"
                      className={`flex items-center justify-center px-3 py-2.5 text-center font-semibold text-accent ${
                        mIdx === 0 ? "border-l border-border" : ""
                      }`}
                      title={mgr.name || undefined}
                    >
                      <span className="truncate">{mgr.name || ""}</span>
                    </div>
                  ))}
                  {Array.from({ length: padCount }).map((_, pIdx) => (
                    <div
                      key={`pad-${pIdx}`}
                      role="cell"
                      className={
                        managers.length === 0 && pIdx === 0 ? "border-l border-border" : ""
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
                      className="grid items-stretch border-t border-border"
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
                        className="flex items-center justify-end px-3 py-3 text-right tabular-nums text-primary"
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
                          <input
                            type="number"
                            min={1}
                            max={100}
                            step="any"
                            value={employeeItem.actualValue ?? ""}
                            aria-invalid={employeeInvalid || undefined}
                            onChange={(e) =>
                              applyActualInputChange(e.target.value, (value) =>
                                onUpdateItem(employeeItem.id, value),
                              )
                            }
                            onBlur={() =>
                              clampActualInputBlur(employeeItem.actualValue, (value) =>
                                onUpdateItem(employeeItem.id, value),
                              )
                            }
                            aria-label={`Thực tế nhân viên: ${employeeItem.kpiIndicatorName ?? row.title}`}
                            className={`ds-eval-input text-right tabular-nums ${
                              employeeInvalid ? "ds-eval-invalid" : ""
                            }`}
                          />
                        ) : (
                          <span className="text-primary">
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
                              <input
                                type="number"
                                min={1}
                                max={100}
                                step="any"
                                value={managerItem.managerActualValue ?? ""}
                                aria-invalid={mgrInvalid || undefined}
                                onChange={(e) =>
                                  applyActualInputChange(e.target.value, (value) =>
                                    onUpdateManagerItem(managerItem.id, value),
                                  )
                                }
                                onBlur={() =>
                                  clampActualInputBlur(managerItem.managerActualValue, (value) =>
                                    onUpdateManagerItem(managerItem.id, value),
                                  )
                                }
                                aria-label={`Giá trị ${mgr.name || "quản lý"}: ${row.title}`}
                                className={`ds-eval-input text-right tabular-nums ${
                                  mgrInvalid ? "ds-eval-invalid" : ""
                                }`}
                              />
                            ) : (
                              <span className="text-primary">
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
            className="ds-eval-total-row grid items-stretch"
            style={{ gridTemplateColumns: gridCols }}
          >
            <div role="cell" className="px-4 py-3 text-primary">
              Tổng điểm:
            </div>
            <div role="cell" />
            <div
              role="cell"
              className="flex items-center justify-end border-l border-border px-3 py-3 text-right tabular-nums text-primary"
            >
              {evalNumberFmt.format(employeeTotalScore)}
            </div>
            {Array.from({ length: managerColumnCount }).map((_, idx) => (
              <div
                key={`mgr-total-${idx}`}
                role="cell"
                className="flex items-center justify-end border-l border-border px-3 py-3 text-right tabular-nums text-primary"
              >
                {idx === managerColumnCount - 1 ? evalNumberFmt.format(managerTotalScore) : ""}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
