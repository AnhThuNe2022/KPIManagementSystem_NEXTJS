"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Link2,
  SlidersHorizontal,
} from "lucide-react";
import {
  AppButton,
  AppIconButton,
  AppSelect,
  ConfirmDialog,
  InlineErrorBanner,
  PageFrame,
  useAppToast,
  type SelectOption,
} from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import type { KPIEvaluationDto, TemplatePeriodOption } from "../../types";
import {
  flattenTemplatePeriods,
  formatPeriodSubLabel,
  halfYearLabel,
} from "../../utils/templatePeriodFlatten";
import { KpiSelfEvaluationView } from "./KpiSelfEvaluationView";

export interface KpiPeriodSelectorViewProps {
  initialPeriodTemplateId?: string;
}

export function KpiPeriodSelectorView({
  initialPeriodTemplateId = "",
}: KpiPeriodSelectorViewProps) {
  const showToast = useAppToast();

  const [rows, setRows] = useState<TemplatePeriodOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [activePeriodTemplateId, setActivePeriodTemplateId] = useState(initialPeriodTemplateId);
  const [isFilterExpanded, setIsFilterExpanded] = useState(!initialPeriodTemplateId);
  const [collapseSettled, setCollapseSettled] = useState(!initialPeriodTemplateId);

  const [evaluationTypeId, setEvaluationTypeId] = useState("");
  const [periodType, setPeriodType] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [quarter, setQuarter] = useState("");
  const [halfYear, setHalfYear] = useState("");

  const [isFormDirty, setIsFormDirty] = useState(false);
  const [pendingSwitchId, setPendingSwitchId] = useState<string | null>(null);
  const [loadedMeta, setLoadedMeta] = useState<{ title: string; subtitle: string } | null>(null);

  const hydratedRef = useRef(false);

  // Sync when Next.js route prop changes (e.g. clicking sidebar link back to /kpievaluation)
  useEffect(() => {
    setActivePeriodTemplateId(initialPeriodTemplateId);
    if (!initialPeriodTemplateId) {
      setIsFilterExpanded(true);
      setLoadedMeta(null);
    } else {
      setIsFilterExpanded(false);
    }
  }, [initialPeriodTemplateId]);

  // Keep overflow: visible once expanded so Select popovers & focus rings never clip
  useEffect(() => {
    if (!isFilterExpanded) {
      setCollapseSettled(false);
      return;
    }
    const timer = window.setTimeout(() => setCollapseSettled(true), 250);
    return () => window.clearTimeout(timer);
  }, [isFilterExpanded]);

  // Escape collapses the filter panel when a form is already open underneath
  useEffect(() => {
    if (!isFilterExpanded || !activePeriodTemplateId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFilterExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePeriodTemplateId, isFilterExpanded]);

  // Load all available template periods once
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    evaluationFormApi
      .getTemplatePeriods(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRows(flattenTemplatePeriods(res));
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isAbortError(cause)) {
          setError(getErrorMessage(cause, "Không tải được danh sách kỳ đánh giá KPI."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retryKey]);

  const hydrateFromRow = useCallback((row: TemplatePeriodOption) => {
    setEvaluationTypeId(row.evaluationTypeId);
    setPeriodType(row.periodType);
    setYear(row.year);
    setMonth(row.periodType === "Month" ? row.month : "");
    setQuarter(row.periodType === "Quarter" ? row.quarter : "");
    setHalfYear(row.periodType === "HaftYear" ? row.halfYear : "");
  }, []);

  // Hydrate initial filter values if opened directly at /kpievaluation/[id]
  useEffect(() => {
    if (!rows.length || hydratedRef.current) return;
    hydratedRef.current = true;

    if (activePeriodTemplateId) {
      const matched = rows.find((r) => r.templatePeriodId === activePeriodTemplateId);
      if (matched) hydrateFromRow(matched);
    }
  }, [activePeriodTemplateId, hydrateFromRow, rows]);

  const activeRow = useMemo(
    () =>
      activePeriodTemplateId
        ? rows.find((r) => r.templatePeriodId === activePeriodTemplateId) ?? null
        : null,
    [activePeriodTemplateId, rows],
  );

  // Step 1: Evaluation type (all available types across all years, exact legacy order)
  const typeOptions = useMemo<SelectOption[]>(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (!map.has(r.evaluationTypeId)) map.set(r.evaluationTypeId, r.evaluationTypeName);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [rows]);

  const rowsByType = useMemo(
    () => (evaluationTypeId ? rows.filter((r) => r.evaluationTypeId === evaluationTypeId) : []),
    [evaluationTypeId, rows],
  );

  // Khi tất cả periodTypes của loại đánh giá đều là periodType == 0 ("None"), ẩn bước "Loại kỳ" và lấy thẳng templatePeriodId
  const isAllNonePeriodType = useMemo(
    () => rowsByType.length > 0 && rowsByType.every((r) => r.periodType === "None"),
    [rowsByType],
  );

  // Step 2: Period type (all period types under the chosen evaluation type)
  const periodTypeOptions = useMemo<SelectOption[]>(() => {
    const map = new Map<string, string>();
    for (const r of rowsByType) {
      if (!map.has(r.periodType)) map.set(r.periodType, r.periodTypeName);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [rowsByType]);

  const rowsByPeriodType = useMemo(
    () => (periodType ? rowsByType.filter((r) => r.periodType === periodType) : []),
    [periodType, rowsByType],
  );

  // Step 3: Time — Year + Month / Quarter / HalfYear
  const yearOptions = useMemo<SelectOption[]>(() => {
    const years = Array.from(new Set(rowsByPeriodType.map((r) => r.year).filter(Boolean))).sort(
      (a, b) => Number(b) - Number(a),
    );
    return years.map((y) => ({ value: y, label: `Năm ${y}` }));
  }, [rowsByPeriodType]);

  const rowsByYear = useMemo(
    () => (year ? rowsByPeriodType.filter((r) => r.year === year) : []),
    [rowsByPeriodType, year],
  );

  const monthOptions = useMemo<SelectOption[]>(() => {
    const months = Array.from(new Set(rowsByYear.map((r) => r.month).filter(Boolean))).sort(
      (a, b) => Number(a) - Number(b),
    );
    return months.map((m) => ({ value: m, label: `Tháng ${m}` }));
  }, [rowsByYear]);

  const quarterOptions = useMemo<SelectOption[]>(() => {
    const qs = Array.from(new Set(rowsByYear.map((r) => r.quarter).filter(Boolean))).sort(
      (a, b) => Number(a) - Number(b),
    );
    return qs.map((q) => ({ value: q, label: `Quý ${q}` }));
  }, [rowsByYear]);

  const halfYearOptions = useMemo<SelectOption[]>(() => {
    const hs = Array.from(new Set(rowsByYear.map((r) => r.halfYear).filter(Boolean))).sort(
      (a, b) => Number(a) - Number(b),
    );
    return hs.map((h) => ({ value: h, label: halfYearLabel(h) }));
  }, [rowsByYear]);

  const chosenRow = useMemo(() => {
    if (!evaluationTypeId) return null;
    if (isAllNonePeriodType) return rowsByType[0] ?? null;
    if (!periodType) return null;
    if (periodType === "None") return rowsByPeriodType[0] ?? null;
    if (!year) return null;
    if (periodType === "Year") return rowsByYear[0] ?? null;
    if (periodType === "Month") {
      return month ? rowsByYear.find((r) => r.month === month) ?? null : null;
    }
    if (periodType === "Quarter") {
      return quarter ? rowsByYear.find((r) => r.quarter === quarter) ?? null : null;
    }
    if (periodType === "HaftYear") {
      return halfYear ? rowsByYear.find((r) => r.halfYear === halfYear) ?? null : null;
    }
    return rowsByYear[0] ?? null;
  }, [
    evaluationTypeId,
    halfYear,
    isAllNonePeriodType,
    month,
    periodType,
    quarter,
    rowsByPeriodType,
    rowsByType,
    rowsByYear,
    year,
  ]);

  const showStep3 = Boolean(!isAllNonePeriodType && periodType && periodType !== "None");

  const commitSwitchPeriod = useCallback((nextId: string) => {
    setPendingSwitchId(null);
    setIsFormDirty(false);
    setLoadedMeta(null);
    setActivePeriodTemplateId(nextId);
    setIsFilterExpanded(false);
    if (typeof window !== "undefined") {
      const targetPath = nextId ? `/kpievaluation/${encodeURIComponent(nextId)}` : "/kpievaluation";
      window.history.replaceState(null, "", targetPath);
    }
  }, []);

  const handleApply = () => {
    if (!chosenRow) return;
    const nextId = chosenRow.templatePeriodId;
    if (nextId === activePeriodTemplateId) {
      setIsFilterExpanded(false);
      return;
    }
    if (activePeriodTemplateId && isFormDirty) {
      setPendingSwitchId(nextId);
      return;
    }
    commitSwitchPeriod(nextId);
  };

  const handleToggleFilter = () => {
    setIsFilterExpanded((prev) => {
      const next = !prev;
      if (next && activeRow) {
        hydrateFromRow(activeRow);
      }
      return next;
    });
  };

  const handleCopyLink = async () => {
    if (!activePeriodTemplateId || typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/kpievaluation/${encodeURIComponent(activePeriodTemplateId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("success", "Đã sao chép đường dẫn kỳ đánh giá.", "kpi-copy-url-ok");
    } catch {
      showToast("info", shareUrl, "kpi-copy-url-fallback");
    }
  };

  const handleEvaluationLoaded = useCallback((evaluation: KPIEvaluationDto | null) => {
    if (!evaluation) {
      setLoadedMeta(null);
      return;
    }
    setLoadedMeta({
      title: evaluation.kpiTemplateName || "Bản đánh giá KPI",
      subtitle: evaluation.periodName || evaluation.period || "",
    });
  }, []);

  const handleEvaluationDeleted = useCallback(() => {
    setIsFormDirty(false);
    setLoadedMeta(null);
    setActivePeriodTemplateId("");
    setIsFilterExpanded(true);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/kpievaluation");
    }
  }, []);

  const handleRequestChangePeriod = useCallback(() => {
    setIsFilterExpanded(true);
  }, []);

  const hasActiveEvaluation = Boolean(activePeriodTemplateId);
  const chosenSubLabel = chosenRow ? formatPeriodSubLabel(chosenRow) : "";

  const activeChips = useMemo(() => {
    if (activeRow) {
      const chips: Array<{ label: string; emphasis?: boolean }> = [];
      chips.push({ label: activeRow.evaluationTypeName, emphasis: true });
      if (activeRow.periodType !== "None") {
        chips.push({ label: activeRow.periodTypeName });
      }
      if (activeRow.year && activeRow.periodType !== "None") {
        chips.push({ label: `Năm ${activeRow.year}` });
      }
      const sub = formatPeriodSubLabel(activeRow);
      if (sub && activeRow.periodType !== "Year" && activeRow.periodType !== "None") {
        chips.push({ label: sub });
      }
      return chips;
    }
    if (loadedMeta) {
      const chips: Array<{ label: string; emphasis?: boolean }> = [];
      if (loadedMeta.subtitle) chips.push({ label: loadedMeta.subtitle, emphasis: true });
      if (loadedMeta.title) chips.push({ label: loadedMeta.title });
      return chips;
    }
    if (activePeriodTemplateId) {
      return [{ label: `Kỳ đánh giá #${activePeriodTemplateId}`, emphasis: true }];
    }
    return [];
  }, [activePeriodTemplateId, activeRow, loadedMeta]);

  return (
    <PageFrame>
      <div className="flex w-full flex-col gap-5">
        <section
          className="ds-eval-filter-card group/fcard"
          data-expanded={isFilterExpanded ? "true" : "false"}
          data-collapsed={hasActiveEvaluation && !isFilterExpanded ? "true" : "false"}
          aria-label="Chọn kỳ đánh giá KPI"
        >
          {/* Compact header when expanded; single-line summary bar when collapsed */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-3.5 sm:group-data-[expanded=true]/fcard:px-6 sm:group-data-[expanded=true]/fcard:pt-[1.125rem] sm:group-data-[expanded=true]/fcard:pb-3.5 max-[640px]:gap-3 max-[640px]:px-4 max-[640px]:py-3.5">
            <div className="flex w-full min-w-0 items-start gap-3 sm:w-auto sm:flex-1 sm:basis-[260px] sm:items-center">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.625rem] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-text-accent)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
                aria-hidden="true"
              >
                {hasActiveEvaluation && !isFilterExpanded ? (
                  <SlidersHorizontal className="h-4 w-4" />
                ) : (
                  <Calendar className="h-4 w-4" />
                )}
              </span>

              {hasActiveEvaluation && !isFilterExpanded ? (
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeChips.map((chip, idx) => (
                      <span
                        key={`${chip.label}-${idx}`}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-[var(--color-background-muted)] px-2.5 py-1 text-xs font-semibold leading-[1.25] text-primary data-[emphasis=true]:border-[color-mix(in_srgb,var(--color-accent)_36%,transparent)] data-[emphasis=true]:bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] data-[emphasis=true]:text-[var(--color-text-accent)] max-[640px]:max-w-full max-[640px]:whitespace-normal max-[640px]:[overflow-wrap:anywhere]"
                        data-emphasis={chip.emphasis ? "true" : undefined}
                      >
                        {chip.label}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold tracking-tight text-primary">
                    Chọn kỳ đánh giá
                  </h2>
                  <p className="text-xs text-secondary sm:text-sm">
                    Chọn loại đánh giá, loại kỳ và thời gian để mở phiếu ngay bên dưới.
                  </p>
                </div>
              )}
            </div>

            {hasActiveEvaluation ? (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 sm:w-auto sm:shrink-0 sm:justify-end sm:border-t-0 sm:pt-0">
                <AppButton
                  label="Đánh giá của tôi"
                  variant="ghost"
                  size="sm"
                  icon={<ArrowLeft className="h-4 w-4" />}
                  href="/my/evaluation"
                />
                <div className="flex items-center gap-2">
                  <AppIconButton
                    label="Sao chép đường dẫn kỳ đánh giá"
                    tooltip="Sao chép liên kết"
                    variant="secondary"
                    size="sm"
                    icon={<Link2 className="h-4 w-4" />}
                    onClick={() => void handleCopyLink()}
                  />
                  <AppButton
                    label={isFilterExpanded ? "Thu gọn" : "Đổi kỳ"}
                    variant="secondary"
                    size="sm"
                    className="inline-flex items-center gap-1.5 transition-transform duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]"
                    endContent={
                      <ChevronDown
                        className="h-4 w-4 transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-[open=true]:rotate-180"
                        data-open={isFilterExpanded ? "true" : "false"}
                        aria-hidden="true"
                      />
                    }
                    onClick={handleToggleFilter}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* Collapsible 2-above / 2-below step layout */}
          <div
            className="ds-eval-filter-collapse group/collapse"
            data-open={isFilterExpanded ? "true" : "false"}
            data-settled={collapseSettled ? "true" : "false"}
            aria-hidden={!isFilterExpanded}
          >
            <div className="ds-eval-filter-collapse-inner">
              <div className="-translate-y-1.5 border-t border-border px-6 pt-[1.125rem] pb-5 transition-transform duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[open=true]/collapse:translate-y-0 max-[640px]:p-4">
                {error ? (
                  <InlineErrorBanner
                    title="Không tải được kỳ đánh giá"
                    message={error}
                    onRetry={() => setRetryKey((v) => v + 1)}
                  />
                ) : loading ? (
                  <div className="grid gap-5 md:grid-cols-2">
                    <Skeleton width="100%" height={72} index={0} />
                    <Skeleton width="100%" height={72} index={1} />
                  </div>
                ) : rows.length === 0 ? (
                  <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-secondary">
                    Hiện chưa có kỳ đánh giá khả dụng.
                  </p>
                ) : (
                  <>
                    <div className={isAllNonePeriodType ? "grid gap-5" : "grid gap-5 md:grid-cols-2"}>
                      <div>
                        <div className="mb-2 flex items-center gap-2.5">
                          <span className="ds-eval-step-badge h-7 w-7 text-xs">1</span>
                          <h3 className="text-[0.9375rem] font-bold text-primary">Loại đánh giá</h3>
                        </div>
                        <AppSelect
                          label="Loại đánh giá"
                          isLabelHidden={true}
                          placeholder="Chọn loại đánh giá"
                          options={typeOptions}
                          value={evaluationTypeId}
                          isDisabled={!typeOptions.length}
                          onChange={(next) => {
                            setEvaluationTypeId(next);
                            const nextRows = next
                              ? rows.filter((r) => r.evaluationTypeId === next)
                              : [];
                            const allNone =
                              nextRows.length > 0 && nextRows.every((r) => r.periodType === "None");
                            setPeriodType(allNone ? "None" : "");
                            setYear("");
                            setMonth("");
                            setQuarter("");
                            setHalfYear("");
                          }}
                        />
                      </div>

                      {!isAllNonePeriodType ? (
                        <div>
                          <div className="mb-2 flex items-center gap-2.5">
                            <span className="ds-eval-step-badge h-7 w-7 text-xs">2</span>
                            <h3 className="text-[0.9375rem] font-bold text-primary">Loại kỳ</h3>
                          </div>
                          <AppSelect
                            label="Loại kỳ"
                            isLabelHidden={true}
                            placeholder="Chọn loại kỳ"
                            options={periodTypeOptions}
                            value={periodType}
                            isDisabled={!evaluationTypeId || !periodTypeOptions.length}
                            onChange={(next) => {
                              setPeriodType(next);
                              setYear("");
                              setMonth("");
                              setQuarter("");
                              setHalfYear("");
                            }}
                          />
                        </div>
                      ) : null}

                      {showStep3 ? (
                        <div className="ds-eval-form-stage md:col-span-2">
                          <div className="mb-2 flex items-center gap-2.5">
                            <span className="ds-eval-step-badge h-7 w-7 text-xs">3</span>
                            <h3 className="text-[0.9375rem] font-bold text-primary">Thời gian</h3>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <AppSelect
                              label="Năm"
                              placeholder="Chọn năm"
                              options={yearOptions}
                              value={year}
                              isDisabled={!yearOptions.length}
                              onChange={(next) => {
                                setYear(next);
                                setMonth("");
                                setQuarter("");
                                setHalfYear("");
                              }}
                            />

                            {periodType === "Month" ? (
                              <AppSelect
                                label="Tháng"
                                placeholder="Chọn tháng"
                                options={monthOptions}
                                value={month}
                                isDisabled={!year || !monthOptions.length}
                                onChange={setMonth}
                              />
                            ) : periodType === "Quarter" ? (
                              <AppSelect
                                label="Quý"
                                placeholder="Chọn quý"
                                options={quarterOptions}
                                value={quarter}
                                isDisabled={!year || !quarterOptions.length}
                                onChange={setQuarter}
                              />
                            ) : periodType === "HaftYear" ? (
                              <AppSelect
                                label="Nửa năm"
                                placeholder="Chọn nửa năm"
                                options={halfYearOptions}
                                value={halfYear}
                                isDisabled={!year || !halfYearOptions.length}
                                onChange={setHalfYear}
                              />
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-5 flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                      {chosenRow ? (
                        <p className="flex items-center gap-2 text-sm text-secondary">
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          <span>
                            {chosenRow.evaluationTypeName}
                            {chosenRow.periodType !== "None"
                              ? ` · ${chosenRow.periodTypeName}`
                              : ""}
                            {chosenSubLabel &&
                            chosenRow.periodType !== "Year" &&
                            chosenRow.periodType !== "None"
                              ? ` · ${chosenSubLabel}`
                              : ""}
                            {chosenRow.year && chosenRow.periodType !== "None"
                              ? ` (${chosenRow.year})`
                              : ""}
                          </span>
                        </p>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center justify-end gap-2">
                        {hasActiveEvaluation ? (
                          <AppButton
                            label="Đóng bộ lọc"
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsFilterExpanded(false)}
                          />
                        ) : null}
                        <AppButton
                          label="Áp dụng"
                          variant="primary"
                          endContent={<ArrowRight className="h-4 w-4" />}
                          isDisabled={loading || !chosenRow}
                          onClick={handleApply}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Evaluation Form Stage directly beneath the filter bar */}
        {hasActiveEvaluation ? (
          <div key={activePeriodTemplateId} className="ds-eval-form-stage">
            <KpiSelfEvaluationView
              periodTemplateId={activePeriodTemplateId}
              embedded={true}
              onDirtyChange={setIsFormDirty}
              onEvaluationLoaded={handleEvaluationLoaded}
              onDeleted={handleEvaluationDeleted}
              onRequestChangePeriod={handleRequestChangePeriod}
            />
          </div>
        ) : (
          <div className="ds-eval-empty-stage flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--color-border-emphasized)] bg-[color-mix(in_srgb,var(--color-background-card)_60%,transparent)] px-6 py-12 text-center">
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-[0.875rem] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-text-accent)]"
              aria-hidden="true"
            >
              <Calendar className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-primary">Chưa chọn kỳ đánh giá</p>
              <p className="max-w-md text-xs leading-5 text-secondary sm:text-sm">
                Chọn loại đánh giá, loại kỳ và thời gian ở trên rồi nhấn <strong>Áp dụng</strong> —
                phiếu đánh giá KPI sẽ hiển thị ngay bên dưới.
              </p>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={pendingSwitchId !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSwitchId(null);
        }}
        title="Chuyển kỳ đánh giá?"
        description="Bạn có thay đổi chưa lưu nháp ở phiếu hiện tại. Nếu chuyển sang kỳ đánh giá khác, các nội dung chưa lưu sẽ bị bỏ qua."
        confirmLabel="Chuyển kỳ"
        cancelLabel="Ở lại"
        confirmVariant="primary"
        onConfirm={() => {
          if (pendingSwitchId) commitSwitchPeriod(pendingSwitchId);
        }}
      />
    </PageFrame>
  );
}
