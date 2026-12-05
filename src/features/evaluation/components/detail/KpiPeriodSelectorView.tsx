"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { ArrowRight, Calendar, CheckCircle2 } from "lucide-react";
import {
  AppButton,
  AppSelect,
  InlineErrorBanner,
  PageFrame,
  type SelectOption,
} from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { evaluationFormApi } from "../../services/evaluationFormApi";
import type { TemplatePeriodOption } from "../../types";
import { flattenTemplatePeriods, halfYearLabel } from "../../utils/templatePeriodFlatten";

export function KpiPeriodSelectorView() {
  const router = useRouter();
  const [rows, setRows] = useState<TemplatePeriodOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [evaluationTypeId, setEvaluationTypeId] = useState("");
  const [periodType, setPeriodType] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [quarter, setQuarter] = useState("");
  const [halfYear, setHalfYear] = useState("");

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
    const hs = Array.from(new Set(rowsByYear.map((r) => r.halfYear).filter(Boolean)));
    return hs.map((h) => ({ value: h, label: halfYearLabel(h) }));
  }, [rowsByYear]);

  const chosenRow = useMemo(() => {
    if (!evaluationTypeId || !periodType) return null;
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
  }, [evaluationTypeId, halfYear, month, periodType, quarter, rowsByPeriodType, rowsByYear, year]);

  const showStep3 = Boolean(periodType && periodType !== "None");

  const chosenSummary = chosenRow
    ? (() => {
        switch (chosenRow.periodType) {
          case "Year":
            return chosenRow.year;
          case "Month":
            return [chosenRow.month && `Tháng ${chosenRow.month}`, chosenRow.year]
              .filter(Boolean)
              .join(" / ");
          case "Quarter":
            return [chosenRow.quarter && `Quý ${chosenRow.quarter}`, chosenRow.year]
              .filter(Boolean)
              .join(" / ");
          case "HaftYear":
            return [halfYearLabel(chosenRow.halfYear), chosenRow.year]
              .filter(Boolean)
              .join(" / ");
          default:
            return chosenRow.name || "Không định kỳ";
        }
      })()
    : "";

  return (
    <PageFrame>
      <section className="ds-eval-card mx-auto w-full max-w-4xl p-6 sm:p-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Đánh giá KPI</span>
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
            Chọn kỳ đánh giá
          </h1>
          <p className="mt-2 text-sm leading-6 text-secondary">
            Chọn loại đánh giá, loại kỳ và thời gian để tiếp tục.
          </p>
        </div>

        {error ? (
          <div className="mt-6">
            <InlineErrorBanner
              title="Không tải được kỳ đánh giá"
              message={error}
              onRetry={() => setRetryKey((v) => v + 1)}
            />
          </div>
        ) : null}

        {!error && !loading && rows.length === 0 ? (
          <p className="mt-6 rounded-xl border border-border bg-muted/40 p-4 text-sm text-secondary">
            Hiện chưa có kỳ đánh giá khả dụng.
          </p>
        ) : null}

        {loading ? (
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <Skeleton width="100%" height={76} index={0} />
            <Skeleton width="100%" height={76} index={1} />
          </div>
        ) : (
          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center gap-2.5">
                <span className="ds-eval-step-badge h-7 w-7 text-xs">1</span>
                <h2 className="text-sm font-semibold text-primary">Loại đánh giá</h2>
              </div>
              <AppSelect
                label="Loại đánh giá"
                placeholder="Chọn loại đánh giá"
                options={typeOptions}
                value={evaluationTypeId}
                isDisabled={!typeOptions.length}
                onChange={(next) => {
                  setEvaluationTypeId(next);
                  setPeriodType("");
                  setYear("");
                  setMonth("");
                  setQuarter("");
                  setHalfYear("");
                }}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2.5">
                <span className="ds-eval-step-badge h-7 w-7 text-xs">2</span>
                <h2 className="text-sm font-semibold text-primary">Loại kỳ</h2>
              </div>
              <AppSelect
                label="Loại kỳ"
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

            {showStep3 ? (
              <div className="md:col-span-2">
                <div className="mb-2 flex items-center gap-2.5">
                  <span className="ds-eval-step-badge h-7 w-7 text-xs">3</span>
                  <h2 className="text-sm font-semibold text-primary">Thời gian</h2>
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
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          {chosenRow ? (
            <p className="flex items-center gap-2 text-sm text-secondary">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                {chosenRow.evaluationTypeName} · {chosenSummary}
              </span>
            </p>
          ) : (
            <span />
          )}
          <AppButton
            label="Áp dụng"
            variant="primary"
            endContent={<ArrowRight className="h-4 w-4" />}
            isDisabled={loading || !chosenRow}
            onClick={() => {
              if (!chosenRow) return;
              router.push(`/kpievaluation/${encodeURIComponent(chosenRow.templatePeriodId)}`);
            }}
          />
        </div>
      </section>
    </PageFrame>
  );
}
