"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Copy, Eye, Info, Lock, RotateCcw, Save } from "lucide-react";
import {
  AppButton,
  AppSelect,
  CompanyChip,
  ConfirmDialog,
  DetailDialog,
  InlineErrorBanner,
  TagBadge,
  UserIdentityCell,
  useAppToast,
  useDragScrollX,
  type SelectOption,
} from "@/components/ds";
import { getErrorMessage, isAbortError } from "@/lib/http/request";
import { b2SalaryApi } from "../services/b2SalaryApi";
import type { B2EmployeeMonthUpdateItem, B2SalaryEvaluationRow, B2ScoreRule } from "../types";
import {
  B2_MONTH_NUMBERS,
  getMonthEntry,
  normalizeCoefficientKey,
  readNumericExtra,
} from "../utils/b2Formatters";

interface MonthDraft {
  contractIncome: string;
  baseBonus: string;
  score: string;
  coefficient: string;
  standardDays: string;
  bonusDays: string;
  proposedAmount: string;
  note: string;
}

type MonthDraftMap = Record<number, MonthDraft>;

function buildMonthDraft(row: B2SalaryEvaluationRow, month: number): MonthDraft {
  const entry = getMonthEntry(row, month);
  const extra = entry.extraData ?? {};
  const toStr = (v: number | string | null | undefined) =>
    v === null || v === undefined ? "" : String(v);

  return {
    contractIncome: toStr(readNumericExtra(extra, "total_contract_income")),
    baseBonus: toStr(readNumericExtra(extra, "p2_base_monthly_bonus")),
    score: entry.totalScore === null ? "" : String(entry.totalScore),
    coefficient: normalizeCoefficientKey(extra.p2_coefficient),
    standardDays: toStr(readNumericExtra(extra, "standard_working_days")),
    bonusDays: toStr(readNumericExtra(extra, "bonus_working_days")),
    proposedAmount: toStr(readNumericExtra(extra, "p2_proposed_amount")),
    note: entry.note ?? "",
  };
}

function buildAllMonthDrafts(row: B2SalaryEvaluationRow): MonthDraftMap {
  const map: MonthDraftMap = {};
  for (const m of B2_MONTH_NUMBERS) {
    map[m] = buildMonthDraft(row, m);
  }
  return map;
}

function isMonthDraftEqual(a: MonthDraft, b: MonthDraft): boolean {
  return (
    a.contractIncome.trim() === b.contractIncome.trim() &&
    a.baseBonus.trim() === b.baseBonus.trim() &&
    normalizeCoefficientKey(a.coefficient) === normalizeCoefficientKey(b.coefficient) &&
    a.standardDays.trim() === b.standardDays.trim() &&
    a.bonusDays.trim() === b.bonusDays.trim() &&
    a.proposedAmount.trim() === b.proposedAmount.trim() &&
    a.note.trim() === b.note.trim()
  );
}

function hasMonthDraftData(d: MonthDraft): boolean {
  return Boolean(
    d.contractIncome.trim() ||
    d.baseBonus.trim() ||
    d.score.trim() ||
    d.coefficient.trim() ||
    d.standardDays.trim() ||
    d.bonusDays.trim() ||
    d.proposedAmount.trim() ||
    d.note.trim(),
  );
}

function parseOptionalNumber(raw: string): { ok: boolean; value: number | null } {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return { ok: true, value: null };
  const num = Number(cleaned);
  return Number.isFinite(num) ? { ok: true, value: num } : { ok: false, value: null };
}

function validateMonthDraft(draft: MonthDraft, validFactorKeys: Set<string>): string | null {
  const coeffKey = normalizeCoefficientKey(draft.coefficient);
  if (!coeffKey) {
    return "Vui lòng chọn hệ số thưởng NL.";
  }
  if (validFactorKeys.size > 0 && !validFactorKeys.has(coeffKey)) {
    return `Hệ số thưởng NL không khớp rule (${Array.from(validFactorKeys).join(", ")}).`;
  }

  const numericChecks: Array<[string, string]> = [
    [draft.contractIncome, "Tổng thu nhập HĐLĐ"],
    [draft.baseBonus, "P2 mục tiêu"],
    [draft.standardDays, "Ngày công chuẩn"],
    [draft.bonusDays, "Ngày công tính thưởng"],
    [draft.proposedAmount, "Số tiền thưởng"],
  ];
  for (const [raw, label] of numericChecks) {
    const parsed = parseOptionalNumber(raw);
    if (!parsed.ok || (parsed.value !== null && parsed.value < 0)) {
      return `${label} phải là số không âm.`;
    }
  }
  return null;
}

const GRID_COLS_CLASS =
  "grid-cols-[104px_minmax(106px,1fr)_minmax(96px,0.9fr)_140px_124px_78px_84px_minmax(106px,1fr)_minmax(164px,1.6fr)_64px]";

const CELL_INPUT_CLASS =
  "h-9 w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 text-sm text-primary tabular-nums transition-colors placeholder:text-secondary/50 hover:border-border-emphasized focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60";

export function B2ScoreEditDialog({
  isOpen,
  onOpenChange,
  row,
  year,
  initialMonth,
  onlyMonth,
  onSaved,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  row: B2SalaryEvaluationRow | null;
  year: number;
  initialMonth: number;
  onlyMonth?: number;
  onSaved: () => void;
}) {
  const showToast = useAppToast();
  const rowRefs = useRef<Partial<Record<number, HTMLDivElement | null>>>({});
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const singleMonth =
    typeof onlyMonth === "number" && onlyMonth >= 1 && onlyMonth <= 12 ? onlyMonth : null;
  const displayedMonths = useMemo<readonly number[]>(
    () => (singleMonth ? [singleMonth] : B2_MONTH_NUMBERS),
    [singleMonth],
  );

  useDragScrollX(tableScrollRef, {
    rebindKey: isOpen ? (row?.userOrganizationId ?? 0) : 0,
  });

  const [activeMonth, setActiveMonth] = useState(initialMonth);
  const [baseline, setBaseline] = useState<MonthDraftMap>({});
  const [drafts, setDrafts] = useState<MonthDraftMap>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [saveBannerError, setSaveBannerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [rules, setRules] = useState<B2ScoreRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [rulesReloadTick, setRulesReloadTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    setRulesLoading(true);
    setRulesError(null);
    b2SalaryApi
      .getRules(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setRules(data);
        }
      })
      .catch((cause) => {
        if (controller.signal.aborted || isAbortError(cause)) return;
        setRulesError(getErrorMessage(cause, "Không tải được bảng rule hệ số thưởng NL."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setRulesLoading(false);
      });
    return () => controller.abort();
  }, [isOpen, rulesReloadTick]);

  const ruleMap = useMemo(() => {
    const map = new Map<string, B2ScoreRule>();
    for (const r of rules) {
      const key = normalizeCoefficientKey(r.htFactor);
      if (key) map.set(key, r);
    }
    return map;
  }, [rules]);

  const validFactorKeys = useMemo(() => new Set(ruleMap.keys()), [ruleMap]);

  const baseCoefficientOptions = useMemo<SelectOption[]>(
    () =>
      rules
        .map((r) => normalizeCoefficientKey(r.htFactor))
        .filter(Boolean)
        .map((key) => ({ value: key, label: key })),
    [rules],
  );

  useEffect(() => {
    if (!isOpen || !row) return;
    const safeMonth = singleMonth ?? (initialMonth >= 1 && initialMonth <= 12 ? initialMonth : 1);
    const initialMap = buildAllMonthDrafts(row);
    setActiveMonth(safeMonth);
    setBaseline(initialMap);
    setDrafts(initialMap);
    setRowErrors({});
    setSaveBannerError(null);
    setConfirmDiscardOpen(false);

    const raf = window.requestAnimationFrame(() => {
      rowRefs.current[safeMonth]?.scrollIntoView({ behavior: "auto", block: "nearest" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [initialMonth, isOpen, row, singleMonth]);

  const changedMonths = useMemo(() => {
    if (!row) return [] as number[];
    return displayedMonths.filter((m) => {
      const a = drafts[m];
      const b = baseline[m];
      return Boolean(a && b && !isMonthDraftEqual(a, b));
    });
  }, [baseline, displayedMonths, drafts, row]);

  const changedSet = useMemo(() => new Set(changedMonths), [changedMonths]);

  const updateField = (month: number, field: keyof MonthDraft, value: string) => {
    setActiveMonth(month);
    setDrafts((prev) => ({
      ...prev,
      [month]: {
        ...(prev[month] ?? {
          contractIncome: "",
          baseBonus: "",
          score: "",
          coefficient: "",
          standardDays: "",
          bonusDays: "",
          proposedAmount: "",
          note: "",
        }),
        [field]: value,
      },
    }));
    setRowErrors((prev) => {
      if (!prev[month]) return prev;
      const next = { ...prev };
      delete next[month];
      return next;
    });
  };

  const focusMonthRow = (month: number) => {
    setActiveMonth(month);
    const el = rowRefs.current[month];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const firstInput = el.querySelector<HTMLInputElement>("input:not(:disabled)");
    firstInput?.focus({ preventScroll: true });
  };

  const handleResetMonth = (month: number) => {
    const base = baseline[month];
    if (!base) return;
    setDrafts((prev) => ({ ...prev, [month]: { ...base } }));
    setRowErrors((prev) => {
      if (!prev[month]) return prev;
      const next = { ...prev };
      delete next[month];
      return next;
    });
  };

  const handleResetAll = () => {
    const cloned: MonthDraftMap = {};
    for (const m of B2_MONTH_NUMBERS) {
      if (baseline[m]) cloned[m] = { ...baseline[m] };
    }
    setDrafts(cloned);
    setRowErrors({});
    setSaveBannerError(null);
  };

  const findPreviousDataMonth = (month: number): number | null => {
    for (let m = month - 1; m >= 1; m -= 1) {
      if (drafts[m] && hasMonthDraftData(drafts[m])) return m;
    }
    return null;
  };

  const handleCopyFromPrevious = (month: number) => {
    const sourceMonth = findPreviousDataMonth(month);
    if (!sourceMonth || !drafts[sourceMonth]) return;
    const src = drafts[sourceMonth];
    setActiveMonth(month);
    setDrafts((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        contractIncome: src.contractIncome,
        baseBonus: src.baseBonus,
        standardDays: src.standardDays,
        bonusDays: src.bonusDays,
        coefficient: src.coefficient,
        proposedAmount: src.proposedAmount,
      },
    }));
  };

  const handleRequestClose = (open: boolean) => {
    if (open) return;
    if (isSubmitting) return;
    if (changedMonths.length > 0) {
      setConfirmDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSaveAll = async () => {
    if (!row || isSubmitting || changedMonths.length === 0) return;

    // Validate all dirty months first
    const nextErrors: Record<number, string> = {};
    for (const m of changedMonths) {
      const err = validateMonthDraft(drafts[m], validFactorKeys);
      if (err) nextErrors[m] = err;
    }
    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      const firstErrMonth = Number(Object.keys(nextErrors)[0]);
      focusMonthRow(firstErrMonth);
      showToast("warning", `Vui lòng kiểm tra lại dữ liệu Tháng ${firstErrMonth}.`);
      return;
    }

    setIsSubmitting(true);
    setSaveBannerError(null);

    const monthsPayload: B2EmployeeMonthUpdateItem[] = changedMonths.map((m) => {
      const d = drafts[m];
      return {
        Month: m,
        TotalContractIncome: parseOptionalNumber(d.contractIncome).value,
        P2BaseMonthlyBonus: parseOptionalNumber(d.baseBonus).value,
        P2Coefficient: parseOptionalNumber(d.coefficient).value as number,
        StandardWorkingDays: parseOptionalNumber(d.standardDays).value,
        BonusWorkingDays: parseOptionalNumber(d.bonusDays).value,
        P2ProposedAmount: parseOptionalNumber(d.proposedAmount).value,
        Note: d.note.trim(),
      };
    });

    try {
      await b2SalaryApi.updateEmployeeMonths({
        Year: year,
        UserOrganizationId: row.userOrganizationId,
        Months: monthsPayload,
      });

      setBaseline((prev) => {
        const next = { ...prev };
        for (const m of changedMonths) {
          next[m] = { ...drafts[m] };
        }
        return next;
      });
      setIsSubmitting(false);
      onSaved();
      showToast(
        "success",
        `Đã lưu ${changedMonths.length} tháng (${changedMonths.map((m) => `T${m}`).join(", ")}) cho ${row.employeeName}.`,
      );
      onOpenChange(false);
    } catch (cause) {
      setIsSubmitting(false);
      const message = getErrorMessage(cause, "Không thể cập nhật dữ liệu lương P2.");
      setSaveBannerError(message);
      showToast("error", message);
    }
  };

  return (
    <>
      <DetailDialog
        isOpen={isOpen && Boolean(row)}
        onOpenChange={handleRequestClose}
        title="Chỉnh sửa dữ liệu lương P2"
        purpose="form"
        width="min(1280px, 95vw)"
        bodyScrollable={false}
        headerEndContent={
          row ? (
            <TagBadge
              tone="blue"
              label={
                singleMonth
                  ? `Tháng ${singleMonth} · Năm ${year}`
                  : `Đang chọn: T${activeMonth} · Năm ${year}`
              }
            />
          ) : undefined
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={
                  changedMonths.length > 0
                    ? "font-semibold text-accent"
                    : "font-medium text-secondary"
                }
              >
                {changedMonths.length > 0
                  ? `${changedMonths.length} tháng có thay đổi (${changedMonths.map((m) => `T${m}`).join(", ")})`
                  : "0 tháng có thay đổi"}
              </span>
              {changedMonths.length > 0 ? (
                <AppButton
                  label="Hoàn tác tất cả"
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                  isDisabled={isSubmitting}
                  onClick={handleResetAll}
                />
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <AppButton
                label="Hủy"
                variant="secondary"
                size="sm"
                isDisabled={isSubmitting}
                onClick={() => handleRequestClose(false)}
              />
              <AppButton
                label={
                  changedMonths.length > 0
                    ? `Lưu thay đổi (${changedMonths.length} tháng)`
                    : "Lưu thay đổi"
                }
                variant="primary"
                size="sm"
                icon={<Save className="h-4 w-4" />}
                isLoading={isSubmitting}
                isDisabled={isSubmitting || changedMonths.length === 0}
                onClick={() => void handleSaveAll()}
              />
            </div>
          </div>
        }
      >
        {row ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
            {/* Compact pinned employee strip + T1..T12 quick-jump bar */}
            <div className="flex shrink-0 flex-col gap-2 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <UserIdentityCell name={row.employeeName} code={row.systemCode || "—"} />
                <div className="flex flex-wrap items-center gap-1.5">
                  <CompanyChip companyCode={row.companyCode} companyName={row.companyName} />
                  {row.departmentName ? (
                    <TagBadge tone="neutral" label={row.departmentName} />
                  ) : null}
                  {row.jobTitle ? <TagBadge tone="blue" label={row.jobTitle} /> : null}
                </div>
              </div>

              {!singleMonth ? (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
                  <span className="inline-flex items-center gap-1 pr-1 text-xs font-semibold text-secondary">
                    <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Chuyển nhanh:</span>
                  </span>
                  {B2_MONTH_NUMBERS.map((m) => {
                    const isSelected = m === activeMonth;
                    const isChanged = changedSet.has(m);
                    const hasSaved = Boolean(baseline[m] && hasMonthDraftData(baseline[m]));
                    const hasErr = Boolean(rowErrors[m]);

                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => focusMonthRow(m)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums transition-colors ${hasErr
                          ? "border-red-ring bg-red-subtle text-red-vivid"
                          : isSelected
                            ? "border-blue-ring bg-blue-subtle text-blue-vivid"
                            : isChanged
                              ? "border-orange-ring bg-orange-subtle text-orange-vivid"
                              : "border-border bg-surface text-primary hover:bg-muted"
                          }`}
                      >
                        <span>T{m}</span>
                        {hasErr ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-error" aria-hidden="true" />
                        ) : isChanged ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
                        ) : hasSaved ? (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-green-vivid"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Clean info banner explaining auto-generated score rule */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-ring bg-blue-subtle/60 px-3 py-2 text-xs text-blue-vivid">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {singleMonth
                    ? `Nhập hệ số thưởng NL làm gốc cho Tháng ${singleMonth}/${year}; Điểm số sẽ được chọn ngẫu nhiên theo rule tương ứng.`
                    : "Nhập hệ số thưởng NL làm gốc; Điểm số sẽ được chọn ngẫu nhiên theo rule tương ứng. Bảng dưới luôn hiển thị đủ 12 tháng."}
                </span>
              </div>
              {rulesError && rules.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setRulesReloadTick((n) => n + 1)}
                  className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  Tải lại rule
                </button>
              ) : null}
            </div>

            {saveBannerError ? <InlineErrorBanner message={saveBannerError} /> : null}

            {/* Bảng nhập 12 tháng dạng CSS Grid có thanh tiêu đề dính cố định */}
            <div
              ref={tableScrollRef}
              className="min-h-0 flex-1 overflow-auto overscroll-x-contain rounded-xl border border-border bg-surface"
            >
              <div role="table" aria-label={`Bảng chỉnh sửa 12 tháng năm ${year}`} className="min-w-[1162px]">
                <div
                  role="rowgroup"
                  className="sticky top-0 z-10 border-b border-border bg-muted/95 backdrop-blur-xs"
                >
                  <div
                    role="row"
                    className={`grid ${GRID_COLS_CLASS} items-stretch gap-2 px-3 py-2 text-xs font-bold whitespace-nowrap uppercase text-secondary`}
                  >
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Tháng
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Thu nhập HĐLĐ
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      P2 mục tiêu
                    </div>
                    <div
                      role="columnheader"
                      className="-mx-1 -my-2 flex items-center justify-center gap-1 border-l border-border/70 bg-muted px-2 py-2 text-center text-secondary"
                    >
                      <Lock className="h-3 w-3 shrink-0 opacity-65" aria-hidden="true" />
                      <span>Điểm số (tự sinh)</span>
                    </div>
                    <div
                      role="columnheader"
                      className="-mx-1 -my-2 flex items-center justify-center border-x border-blue-ring/45 bg-blue-subtle/85 px-2 py-2 text-center text-blue-vivid"
                    >
                      Hệ số thưởng NL *
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Công chuẩn
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Công thưởng
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Số tiền thưởng
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Ghi chú
                    </div>
                    <div role="columnheader" className="flex items-center justify-center text-center">
                      Nhanh
                    </div>
                  </div>
                </div>

                <div role="rowgroup" className="divide-y divide-border">
                  {displayedMonths.map((m) => {
                    const entry = getMonthEntry(row, m);
                    const d = drafts[m] ?? buildMonthDraft(row, m);
                    const isSelected = m === activeMonth;
                    const isChanged = changedSet.has(m);
                    const errMsg = rowErrors[m];
                    const hasEvalLink = typeof entry.evaluationId === "number" && entry.evaluationId > 0;
                    const prevMonth = singleMonth ? null : findPreviousDataMonth(m);

                    return (
                      <div
                        key={m}
                        ref={(el) => {
                          rowRefs.current[m] = el;
                        }}
                        role="row"
                        onClick={() => setActiveMonth(m)}
                        className={`transition-colors ${errMsg
                          ? "bg-red-subtle/40"
                          : isChanged
                            ? "bg-orange-subtle/35"
                            : isSelected
                              ? "bg-blue-subtle/35"
                              : "hover:bg-muted/30"
                          }`}
                      >
                        <div
                          className={`grid ${GRID_COLS_CLASS} items-center gap-2 px-3 py-2`}
                        >
                          {/* Month label + view evaluation eye */}
                          <div role="cell" className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex min-w-[66px] items-center justify-center rounded-lg border px-2 py-1 text-xs font-bold tabular-nums ${isChanged
                                ? "border-orange-ring bg-orange-subtle text-orange-vivid"
                                : isSelected
                                  ? "border-blue-ring bg-blue-subtle text-blue-vivid"
                                  : "border-border bg-muted/50 text-primary"
                                }`}
                            >
                              Tháng {m}
                            </span>
                            {hasEvalLink ? (
                              <a
                                href={`/p2EvaluationDetail/${entry.evaluationId}`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                title={`Xem chi tiết phiếu P2 #${entry.evaluationId}`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-blue-vivid transition-colors hover:bg-blue-subtle"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <span
                                title="Chưa có phiếu đánh giá liên kết"
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-secondary/40"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Tháng ${m} - Tổng thu nhập HĐLĐ`}
                              value={d.contractIncome}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "contractIncome", e.target.value)}
                              className={`${CELL_INPUT_CLASS} text-left`}
                            />
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Tháng ${m} - P2 mục tiêu`}
                              value={d.baseBonus}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "baseBonus", e.target.value)}
                              className={`${CELL_INPUT_CLASS} text-left`}
                            />
                          </div>

                          <div
                            role="cell"
                            className="-mx-1 -my-2 flex items-center border-l border-border/70 bg-muted/45 px-2 py-2"
                          >
                            <div
                              className="relative w-full"
                              title="Điểm số do hệ thống tự sinh khi lưu — không thể nhập hoặc thay đổi"
                            >
                              <input
                                type="text"
                                disabled
                                aria-label={`Tháng ${m} - Điểm số tự sinh`}
                                placeholder="—"
                                value={d.score}
                                className="h-9 w-full min-w-0 cursor-not-allowed select-none rounded-lg border border-dashed border-border-emphasized/75 bg-muted px-2 pr-6 text-center text-sm font-semibold text-secondary/80 tabular-nums shadow-inner placeholder:text-secondary/50"
                              />
                              <Lock
                                className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-secondary/45"
                                aria-hidden="true"
                              />
                            </div>
                          </div>

                          <div
                            role="cell"
                            className="-mx-1 -my-2 flex items-center border-x border-blue-ring/45 bg-blue-subtle/30 px-2 py-2"
                          >
                            {(() => {
                              const coeffKey = normalizeCoefficientKey(d.coefficient);
                              const isOutlier =
                                Boolean(coeffKey) &&
                                validFactorKeys.size > 0 &&
                                !ruleMap.has(coeffKey);
                              const rowOptions = isOutlier
                                ? [
                                  ...baseCoefficientOptions,
                                  { value: coeffKey, label: `${coeffKey} (!)` },
                                ]
                                : baseCoefficientOptions;

                              return (
                                <AppSelect
                                  label={`Tháng ${m} - Hệ số thưởng NL`}
                                  isLabelHidden
                                  size="sm"
                                  hasSearch={false}
                                  hasClear={false}
                                  placeholder="Chọn"
                                  value={coeffKey}
                                  options={rowOptions}
                                  isDisabled={isSubmitting || (rulesLoading && rules.length === 0)}
                                  onChange={(val) => updateField(m, "coefficient", val)}
                                />
                              );
                            })()}
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Tháng ${m} - Ngày công chuẩn`}
                              value={d.standardDays}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "standardDays", e.target.value)}
                              className={`${CELL_INPUT_CLASS} text-left`}
                            />
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Tháng ${m} - Ngày công tính thưởng`}
                              value={d.bonusDays}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "bonusDays", e.target.value)}
                              className={`${CELL_INPUT_CLASS} text-left`}
                            />
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Tháng ${m} - Số tiền thưởng`}
                              value={d.proposedAmount}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "proposedAmount", e.target.value)}
                              className={`${CELL_INPUT_CLASS} text-left font-semibold`}
                            />
                          </div>

                          <div role="cell">
                            <input
                              type="text"
                              aria-label={`Tháng ${m} - Ghi chú`}
                              placeholder="Ghi chú..."
                              value={d.note}
                              disabled={isSubmitting}
                              onChange={(e) => updateField(m, "note", e.target.value)}
                              className={CELL_INPUT_CLASS}
                            />
                          </div>

                          {/* Row quick actions: copy from previous month / reset dirty row */}
                          <div role="cell" className="flex items-center justify-center gap-1">
                            {prevMonth ? (
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyFromPrevious(m);
                                }}
                                title={`Sao chép thông số từ Tháng ${prevMonth}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:border-blue-ring hover:bg-blue-subtle hover:text-blue-vivid disabled:opacity-40"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                            {isChanged ? (
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleResetMonth(m);
                                }}
                                title={`Hoàn tác thay đổi Tháng ${m}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-orange-ring bg-orange-subtle text-orange-vivid transition-colors hover:opacity-85 disabled:opacity-40"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        {errMsg ? (
                          <div className="px-3 pb-2 text-xs font-medium text-error">
                            Tháng {m}: {errMsg}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDialog>

      <ConfirmDialog
        isOpen={confirmDiscardOpen}
        onOpenChange={setConfirmDiscardOpen}
        title="Bỏ các thay đổi chưa lưu?"
        description={`Bạn đang có ${changedMonths.length} tháng chưa lưu. Nếu đóng cửa sổ, toàn bộ chỉnh sửa sẽ bị hủy.`}
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Tiếp tục sửa"
        confirmVariant="destructive"
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
