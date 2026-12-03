"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, CalendarIcon, CheckCircledIcon } from "@radix-ui/react-icons";
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/SearchableSelect";
import { templatePeriodApi } from "../services/templatePeriodApi";
import type { EvaluationTypePeriodDto, TemplatePeriodOption } from "../types/templatePeriod";
import { normalizePeriodType } from "../services/evaluationPeriodApi";
import { KpiEvaluationDetail } from "./KpiEvaluationDetail";

type Props = { periodTemplateId?: string };
type RawRecord = Record<string, unknown>;

function asRecord(value: unknown): RawRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RawRecord : null;
}

function stringValue(...values: unknown[]): string {
  const value = values.find((item) => item !== null && item !== undefined && String(item).trim() !== "");
  return value === undefined ? "" : String(value).trim();
}

function field(record: RawRecord, key: string): unknown {
  return record[key] ?? record[key[0].toUpperCase() + key.slice(1)];
}

function recordsFrom(value: unknown): RawRecord[] {
  if (Array.isArray(value)) return value.flatMap((item) => {
    const record = asRecord(item);
    if (!record) return [];
    const periodTypes = field(record, "periodTypes");
    if (!Array.isArray(periodTypes)) return [record];
    return periodTypes.flatMap((group) => {
      const groupRecord = asRecord(group);
      const periods = groupRecord && field(groupRecord, "periods");
      if (!groupRecord || !Array.isArray(periods)) return [];
      return periods.flatMap((period) => {
        const periodRecord = asRecord(period);
        return periodRecord ? [{
          ...periodRecord,
          evaluationTypeId: field(record, "evaluationTypeId"),
          evaluationTypeName: field(record, "evaluationTypeName"),
          periodType: field(groupRecord, "periodType"),
          periodTypeName: field(groupRecord, "periodTypeName"),
        }] : [];
      });
    });
  });
  const object = asRecord(value);
  if (!object) return [];
  for (const key of ["data", "items", "evaluationTypes"]) {
    const nested = field(object, key);
    if (nested !== undefined && nested !== value) {
      const records = recordsFrom(nested);
      if (records.length) return records;
    }
  }
  return [];
}

function normalizeRows(value: unknown): TemplatePeriodOption[] {
  return recordsFrom(value).flatMap((row) => {
    const periodType = normalizePeriodType(stringValue(field(row, "periodType")));
    const templatePeriodId = stringValue(field(row, "templatePeriodId"));
    const evaluationTypeId = stringValue(field(row, "evaluationTypeId"));
    const evaluationTypeName = stringValue(field(row, "evaluationTypeName"));
    if (!templatePeriodId || !evaluationTypeId || !evaluationTypeName || !periodType) return [];
    const date = stringValue(field(row, "date"));
    const dateParts = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return [{
      templatePeriodId,
      evaluationTypeId,
      evaluationTypeName,
      periodType,
      periodTypeName: stringValue(field(row, "periodTypeName")),
      year: dateParts?.[1] ?? "",
      month: dateParts?.[2] ? String(Number(dateParts[2])) : "",
      quarter: stringValue(field(row, "quarter")),
      halfYear: stringValue(field(row, "typePeriodHaftYear")),
      status: stringValue(field(row, "status"), field(row, "statusPeriod")),
      name: "",
    }];
  });
}

function uniqueOptions(rows: TemplatePeriodOption[], key: keyof TemplatePeriodOption, label: (value: string) => string = (value) => value): SearchableSelectOption[] {
  const values = [...new Set(rows.map((row) => row[key]).filter(Boolean))];
  return values.map((value) => ({ id: value, name: label(value) }));
}

function periodTypeLabel(value: string) {
  const labels: Record<string, string> = {
    None: "Không định kỳ", Year: "Năm", Month: "Tháng", HaftYear: "Nửa năm", Quarter: "Quý",
  };
  return labels[value] ?? value;
}

function periodTypeName(rows: TemplatePeriodOption[], type: string) {
  return rows.find((row) => row.periodType === type)?.periodTypeName || periodTypeLabel(type);
}

function halfYearLabel(value: string) {
  const normalized = value.toLowerCase();
  if (normalized === "1" || normalized === "first") return "Nửa đầu năm";
  if (normalized === "2" || normalized === "second") return "Nửa cuối năm";
  return value ? `Nửa ${value}` : "";
}

function selectionTitle(row: TemplatePeriodOption) {
  switch (row.periodType) {
    case "Year": return row.year;
    case "Month": return [row.month && `Tháng ${row.month}`, row.year].filter(Boolean).join(" / ");
    case "Quarter": return [row.quarter && `Quý ${row.quarter}`, row.year].filter(Boolean).join(" / ");
    case "HaftYear": return [halfYearLabel(row.halfYear), row.year].filter(Boolean).join(" / ");
    default: return row.name || "Không định kỳ";
  }
}

export function KpiEvaluationPage({ periodTemplateId }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<TemplatePeriodOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [evaluationTypeId, setEvaluationTypeId] = useState("");
  const [periodType, setPeriodType] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [halfYear, setHalfYear] = useState("");
  const [quarter, setQuarter] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    if (periodTemplateId) {
      setLoading(false);
      return () => controller.abort();
    }
    setLoading(true);
    setError("");
    templatePeriodApi.getAll(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRows(normalizeRows(data as EvaluationTypePeriodDto[]));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Không thể tải danh sách kỳ đánh giá. Vui lòng thử lại.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [periodTemplateId]);

  const selectedTypeRows = useMemo(() => rows.filter((row) => row.evaluationTypeId === evaluationTypeId), [rows, evaluationTypeId]);
  const selectedPeriodRows = useMemo(() => selectedTypeRows.filter((row) => row.periodType === periodType), [selectedTypeRows, periodType]);
  const typeOptions = useMemo(() => {
    const seen = new Set<string>();
    return rows.flatMap((row) => {
      if (seen.has(row.evaluationTypeId)) return [];
      seen.add(row.evaluationTypeId);
      return [{ id: row.evaluationTypeId, name: row.evaluationTypeName }];
    });
  }, [rows]);
  const periodTypeOptions = useMemo(() => {
    const seen = new Set<string>();
    return selectedTypeRows.flatMap((row) => {
      if (seen.has(row.periodType)) return [];
      seen.add(row.periodType);
      return [{ id: row.periodType, name: row.periodTypeName || periodTypeLabel(row.periodType) }];
    });
  }, [selectedTypeRows]);

  const yearOptions = useMemo(() => uniqueOptions(selectedPeriodRows, "year", (value) => `Năm ${value}`), [selectedPeriodRows]);
  const timeRows = useMemo(() => selectedPeriodRows.filter((row) => !year || row.year === year), [selectedPeriodRows, year]);
  const monthOptions = useMemo(() => uniqueOptions(timeRows, "month", (value) => `Tháng ${value}`), [timeRows]);
  const quarterOptions = useMemo(() => uniqueOptions(timeRows, "quarter", (value) => `Quý ${value}`), [timeRows]);
  const halfYearOptions = useMemo(() => uniqueOptions(timeRows, "halfYear", halfYearLabel), [timeRows]);

  const chosenRow = useMemo(() => selectedPeriodRows.find((row) => {
    if (row.periodType === "None") return true;
    if (!year || row.year !== year) return false;
    if (row.periodType === "Month") return !!month && row.month === month;
    if (row.periodType === "Quarter") return !!quarter && row.quarter === quarter;
    if (row.periodType === "HaftYear") return !!halfYear && row.halfYear === halfYear;
    return row.periodType === "Year";
  }), [selectedPeriodRows, year, month, quarter, halfYear]);

  if (periodTemplateId) {
    return <KpiEvaluationDetail periodTemplateId={periodTemplateId} />;
  }

  return (
    <section className="mx-auto max-w-4xl rounded-2xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-surface))] p-6 shadow-[var(--shadow-card)] sm:p-8">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[rgb(var(--color-brand))]"><CalendarIcon aria-hidden="true" />Đánh giá KPI</span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[rgb(var(--color-text))] sm:text-3xl">Chọn kỳ đánh giá</h1>
        <p className="mt-2 text-sm leading-6 text-[rgb(var(--color-muted))]">Chọn loại đánh giá, loại kỳ và thời gian để tiếp tục.</p>
      </div>

      {error && <p className="mt-6 rounded-xl border border-[rgb(var(--color-accent)/.3)] bg-[rgb(var(--color-accent)/.08)] p-4 text-sm text-[rgb(var(--color-accent))]" role="alert">{error}</p>}
      {!error && !loading && rows.length === 0 && <p className="mt-6 rounded-xl border border-[rgb(var(--color-border))] bg-[rgb(var(--color-page))] p-4 text-sm text-[rgb(var(--color-muted))]">Hiện chưa có kỳ đánh giá khả dụng.</p>}

      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <Step number="1" title="Loại đánh giá">
          <SearchableSelect id="kpi-evaluation-type" label="Loại đánh giá" value={evaluationTypeId} options={typeOptions} placeholder={loading ? "Đang tải danh sách…" : "Chọn loại đánh giá"} loading={loading} disabled={loading || !typeOptions.length} onChange={(value) => { setEvaluationTypeId(value); setPeriodType(""); setYear(""); setMonth(""); setHalfYear(""); setQuarter(""); }} />
        </Step>
        <Step number="2" title="Loại kỳ">
          <SearchableSelect id="kpi-period-type" label="Loại kỳ" value={periodType} options={periodTypeOptions} placeholder="Chọn loại kỳ" valueLabel={periodType ? periodTypeName(selectedTypeRows, periodType) : undefined} disabled={!evaluationTypeId || !periodTypeOptions.length} onChange={(value) => { setPeriodType(value); setYear(""); setMonth(""); setHalfYear(""); setQuarter(""); }} />
        </Step>
        {periodType && periodType !== "None" && (
          <Step number="3" title="Thời gian" className="md:col-span-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <SearchableSelect id="kpi-period-year" label="Năm" value={year} options={yearOptions} placeholder="Chọn năm" disabled={!yearOptions.length} onChange={(value) => { setYear(value); setMonth(""); setHalfYear(""); setQuarter(""); }} />
              {periodType === "Month" && <SearchableSelect id="kpi-period-month" label="Tháng" value={month} options={monthOptions} placeholder="Chọn tháng" disabled={!year || !monthOptions.length} onChange={setMonth} />}
              {periodType === "Quarter" && <SearchableSelect id="kpi-period-quarter" label="Quý" value={quarter} options={quarterOptions} placeholder="Chọn quý" disabled={!year || !quarterOptions.length} onChange={setQuarter} />}
              {periodType === "HaftYear" && <SearchableSelect id="kpi-period-half-year" label="Nửa năm" value={halfYear} options={halfYearOptions} placeholder="Chọn nửa năm" disabled={!year || !halfYearOptions.length} onChange={setHalfYear} />}
            </div>
          </Step>
        )}
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-[rgb(var(--color-border))] pt-6 sm:flex-row sm:items-center sm:justify-between">
        {chosenRow ? <p className="flex items-center gap-2 text-sm text-[rgb(var(--color-muted))]"><CheckCircledIcon className="text-[rgb(var(--color-brand))]" aria-hidden="true" />{chosenRow.evaluationTypeName} · {selectionTitle(chosenRow)}</p> : <span />}
        <button type="button" disabled={loading || !chosenRow} onClick={() => chosenRow && router.push(`/kpievaluation/${encodeURIComponent(chosenRow.templatePeriodId)}`)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[rgb(var(--color-brand))] px-5 py-2.5 text-sm font-semibold text-[rgb(var(--color-on-brand))] transition hover:bg-[rgb(var(--color-brand-strong))] focus:outline-none focus:ring-4 focus:ring-[rgb(var(--color-brand)/.2)] disabled:cursor-not-allowed disabled:opacity-50">Áp dụng<ArrowRightIcon aria-hidden="true" /></button>
      </div>
    </section>
  );
}

function Step({ number, title, className = "", children }: { number: string; title: string; className?: string; children: React.ReactNode }) {
  return <div className={className}>
    <div className="mb-2 flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgb(var(--color-brand)/.12)] text-xs font-bold text-[rgb(var(--color-brand))]">{number}</span>
      <h2 className="text-sm font-semibold text-[rgb(var(--color-text))]">{title}</h2>
    </div>
    {children}
  </div>;
}

