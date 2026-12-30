"use client";

import React, { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  FileText,
  GitBranch,
} from "lucide-react";
import { EvaluationStatusBadge } from "@/components/ds/DomainBadges";
import { StatusFilterTabs } from "@/components/ds/NavigationTabs";
import { resolveEvaluationStatusGroup } from "@/design-system/registries";
import type { EvaluationDto } from "@/features/evaluation/types";
import { formatDate } from "@/lib/format/formatters";
import { useAnimatedProgress } from "../hooks/useCountUp";
import type { DashboardApprovalNodeState, DashboardLatestFlowSummary } from "../types";

interface DashboardApprovalFlowCardProps {
  loading: boolean;
  flowBusy: boolean;
  flow: DashboardLatestFlowSummary | null;
  recentEvaluations: EvaluationDto[];
  onSelectEval: (evalId: number) => void;
}

function getEvalTabShortLabel(ev: EvaluationDto, idx: number): string {
  const raw = (ev.period || ev.templateName || "").trim();
  if (!raw) return `Phiếu ${idx + 1}`;
  if (/nửa\s*đầu|6\s*tháng\s*đầu/i.test(raw)) {
    const yr = /\b(20\d{2})\b/.exec(raw)?.[1];
    return yr ? `6T1/${yr.slice(2)}` : "6T đầu";
  }
  if (/nửa\s*cuối|6\s*tháng\s*cuối/i.test(raw)) {
    const yr = /\b(20\d{2})\b/.exec(raw)?.[1];
    return yr ? `6T2/${yr.slice(2)}` : "6T cuối";
  }
  const qMatch = /(?:quý|q)\s*([1-4])/i.exec(raw);
  if (qMatch) {
    const yr = /\b(20\d{2})\b/.exec(raw)?.[1];
    return yr ? `Q${qMatch[1]}/${yr.slice(2)}` : `Quý ${qMatch[1]}`;
  }
  if (/miễn\s*nhiệm/i.test(raw)) return "Miễn nhiệm";
  if (/bổ\s*nhiệm/i.test(raw)) return "Bổ nhiệm";
  if (/kế\s*hoạch\s*thử\s*việc/i.test(raw)) return "KH thử việc";
  if (/thử\s*việc/i.test(raw)) return "Thử việc";
  if (/chấm\s*dứt/i.test(raw)) return "HĐLĐ";
  if (/tái\s*ký/i.test(raw)) return "Tái ký";
  if (/điều\s*chỉnh\s*lương/i.test(raw)) return "Lương";
  if (/năng\s*lực/i.test(raw)) return "Năng lực";
  if (/hiệu\s*quả|công\s*việc/i.test(raw)) {
    const yr = /\b(20\d{2})\b/.exec(raw)?.[1];
    return yr ? `KPI ${yr.slice(2)}` : "Hiệu quả";
  }
  const yr = /\b(20\d{2})\b/.exec(raw)?.[1];
  if (yr) return `Kỳ ${yr}`;
  const stripped = raw.replace(/^(?:bảng\s+)?đánh\s+giá\s+(?:để\s+)?/i, "").trim();
  const base = stripped.length >= 3 ? stripped : raw;
  const normalized =
    base === base.toUpperCase() && base !== base.toLowerCase()
      ? base.charAt(0).toUpperCase() + base.slice(1).toLowerCase()
      : base;
  return normalized.length > 12 ? `${normalized.slice(0, 11)}…` : normalized;
}

function getEvalStatusDotTone(status: string): "green" | "orange" | "red" | "blue" {
  const group = resolveEvaluationStatusGroup(status);
  if (group === "done") return "green";
  if (group === "waiting") return "orange";
  if (group === "rejected") return "red";
  return "blue";
}

const FLOW_CAPTION_STATE_CLASSES: Record<DashboardApprovalNodeState, string> = {
  done: "bg-[var(--ribbon-green-bg)] text-[var(--ribbon-green-ink)]",
  current: "bg-[var(--ribbon-orange-bg)] text-[var(--ribbon-orange-ink)]",
  rejected: "bg-[var(--ribbon-red-bg)] text-[var(--ribbon-red-ink)]",
  pending: "bg-[var(--ribbon-neutral-bg)] text-[var(--ribbon-neutral-ink)]",
};

function getNodeCaption(
  state: DashboardApprovalNodeState,
  approvalDate?: string | null,
): string {
  const dateStr = approvalDate ? formatDate(approvalDate) : "";
  if (state === "done") return dateStr ? `Đã duyệt · ${dateStr}` : "Đã phê duyệt";
  if (state === "current") return "Đang chờ duyệt";
  if (state === "rejected") return "Yêu cầu sửa lại";
  return "Chưa đến lượt";
}

export function DashboardApprovalTabs({
  recentEvaluations,
  selectedId,
  onSelectEval,
  variant = "default",
}: Pick<DashboardApprovalFlowCardProps, "recentEvaluations" | "onSelectEval"> & {
  selectedId: number | undefined;
  variant?: "default" | "spatial";
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const recentTabs = recentEvaluations.slice(0, 3).map((ev, idx) => ({
    evaluation: ev,
    label: getEvalTabShortLabel(ev, idx),
  }));
  if (recentTabs.length < 2) return null;

  const labelCounts = new Map<string, number>();
  for (const { label } of recentTabs) {
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  const seenLabels = new Map<string, number>();
  const items = recentTabs.map(({ evaluation, label }) => {
    const index = (seenLabels.get(label) ?? 0) + 1;
    seenLabels.set(label, index);
    const dotTone = getEvalStatusDotTone(evaluation.status);
    return {
      value: String(evaluation.id),
      label: (labelCounts.get(label) ?? 0) > 1 ? `${label} #${index}` : label,
      title: evaluation.period || evaluation.templateName || `Phiếu #${evaluation.id}`,
      dotTone,
      icon: <span className="ds-dash-viz-dot" data-tone={dotTone} aria-hidden="true" />,
    };
  });

  const activeValue = selectedId !== undefined ? String(selectedId) : items[0].value;

  if (variant === "spatial") {
    const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = -1;
      if (e.key === "ArrowRight") nextIndex = (index + 1) % items.length;
      else if (e.key === "ArrowLeft") nextIndex = (index - 1 + items.length) % items.length;
      else if (e.key === "Home") nextIndex = 0;
      else if (e.key === "End") nextIndex = items.length - 1;
      if (nextIndex === -1) return;
      e.preventDefault();
      const target = items[nextIndex];
      if (!target) return;
      onSelectEval(Number(target.value));
      tabRefs.current[nextIndex]?.focus();
    };

    return (
      <div
        role="tablist"
        aria-label="Chọn phiếu KPI"
        className="grid w-full gap-1 rounded-[10px] border border-[var(--d2-glass-border)] bg-[color-mix(in_srgb,var(--color-background-muted)_45%,transparent)] p-[3px]"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item, idx) => {
          const isSelected = activeValue === item.value;
          return (
            <button
              key={item.value}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              title={item.title}
              onClick={() => onSelectEval(Number(item.value))}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="ds-interactive inline-flex h-7 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-[7px] border border-transparent px-1.5 text-xs font-semibold text-secondary hover:bg-[color-mix(in_srgb,var(--d2-glass-bg)_70%,transparent)] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-selected:border-[color-mix(in_srgb,var(--d2-ember)_42%,var(--d2-glass-border))] aria-selected:bg-[var(--d2-glass-bg-hover)] aria-selected:font-bold aria-selected:text-primary aria-selected:shadow-[0_1px_4px_0_var(--shell-shadow-soft)]"
            >
              <span className="ds-dash-viz-dot" data-tone={item.dotTone} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-auto">
      <StatusFilterTabs
        label="Chọn phiếu KPI"
        items={items}
        value={activeValue}
        onChange={(value) => onSelectEval(Number(value))}
      />
    </div>
  );
}

export function DashboardApprovalFlowCard({
  loading,
  flowBusy,
  flow,
  recentEvaluations,
  onSelectEval,
}: DashboardApprovalFlowCardProps) {
  const ready = !loading && !flowBusy && Boolean(flow);
  const progress = useAnimatedProgress({
    active: ready,
    durationMs: 680,
    delayMs: 100,
    replayKey: flow ? `${flow.evaluationId}:${flow.completedSteps}:${flow.totalSteps}` : "empty",
  });

  const nodes = flow?.nodes ?? [];
  const ringR = 12;
  const ringCirc = 2 * Math.PI * ringR;
  const animatedPct = (flow?.progressPct ?? 0) * progress;
  const ringOffset = ringCirc * (1 - animatedPct / 100);

  return (
    <section
      aria-label="Hành trình phê duyệt phiếu KPI gần nhất"
      className="ds-dash-card flex flex-col gap-[0.85rem]"
    >
      {/* Single-row crisp header: identity left, evaluation switcher + CTA right */}
      <div className="flex flex-col items-stretch justify-between gap-x-4 gap-y-3 min-[769px]:flex-row min-[769px]:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--ribbon-blue-border)] bg-[color-mix(in_srgb,var(--ribbon-blue-dot)_14%,var(--color-background-surface))] text-[var(--ribbon-blue-ink)]"
            aria-hidden="true"
          >
            <GitBranch className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-[var(--shell-sidebar-strong)]">
                Hành trình phê duyệt
              </h2>
              {flow ? (
                <EvaluationStatusBadge
                  status={flow.status}
                  displayLabel={flow.displayStatus}
                  compact
                />
              ) : null}
              {flow ? (
                <span
                  className="inline-flex items-center gap-[5px] rounded-full border border-border bg-[color-mix(in_srgb,var(--color-background-muted)_60%,var(--color-background-surface))] py-[2px] pr-2 pl-[5px] text-xs font-bold tabular-nums text-secondary"
                  title={`Hoàn thành ${flow.completedSteps}/${flow.totalSteps} bước`}
                >
                  <svg viewBox="0 0 30 30" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <circle
                      cx="15"
                      cy="15"
                      r={ringR}
                      className="ds-dash-viz-track"
                      strokeWidth="3.2"
                      fill="none"
                    />
                    <circle
                      cx="15"
                      cy="15"
                      r={ringR}
                      className="ds-dash-flow-ring-fill"
                      strokeWidth="3.2"
                      fill="none"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90 15 15)"
                    />
                  </svg>
                  <span>
                    {flow.completedSteps}/{flow.totalSteps} bước
                  </span>
                </span>
              ) : null}
            </div>

            {flow ? (
              <p
                className="mt-0.5 truncate text-xs text-secondary"
                title={`${flow.title} · ${flow.period}`}
              >
                {flow.period && flow.period !== flow.title ? flow.period : flow.title}
                {flow.submitDate ? ` · Nộp ${formatDate(flow.submitDate)}` : ""}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-secondary">
                Theo dõi trực tiếp phiếu KPI đang dừng ở cấp phê duyệt nào
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-[0.65rem] min-[769px]:justify-start">
          <DashboardApprovalTabs
            recentEvaluations={recentEvaluations}
            selectedId={flow?.evaluationId}
            onSelectEval={onSelectEval}
          />
          {flow ? (
            <Link
              href={flow.href}
              className="group inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-xs font-bold text-accent no-underline transition-opacity duration-150"
            >
              <span>{flow.editable ? "Cập nhật" : "Mở phiếu"}</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[3px]"
                aria-hidden="true"
              />
            </Link>
          ) : null}
        </div>
      </div>

      {/* Per-Segment Horizontal Pipeline (zero nested card, zero line crossing circles) */}
      {loading || flowBusy ? (
        <div
          className="border-t border-[color-mix(in_srgb,var(--color-border)_62%,transparent)] pt-[0.9rem]"
          aria-busy="true"
        >
          <Skeleton height={74} radius={3} index={0} />
        </div>
      ) : !flow ? (
        <div className="mt-1 flex items-center gap-2 rounded-[10px] border border-dashed border-border bg-[color-mix(in_srgb,var(--color-background-muted)_55%,var(--color-background-surface))] px-3 py-3.5 text-xs text-secondary">
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Bạn chưa có phiếu KPI nào. Bấm vào kỳ đang mở ở đầu trang để khởi tạo.</span>
        </div>
      ) : (
        <div className="border-t border-[color-mix(in_srgb,var(--color-border)_62%,transparent)] pt-[0.9rem]">
          <ol
            className="m-0 flex w-full list-none flex-col gap-[0.65rem] p-0 min-[641px]:grid min-[641px]:gap-0"
            style={{
              gridTemplateColumns: `repeat(${nodes.length}, minmax(0, 1fr))`,
            }}
          >
            {nodes.map((node, idx) => {
              const hasNext = idx < nodes.length - 1;
              const nextNode = hasNext ? nodes[idx + 1] : null;
              const segCompleted =
                node.state === "done" &&
                (nextNode?.state === "done" || nextNode?.state === "current");
              const segState =
                node.state === "done" && nextNode?.state === "done"
                  ? "done"
                  : node.state === "done" && nextNode?.state === "current"
                    ? "active"
                    : node.state === "done" && nextNode?.state === "rejected"
                      ? "rejected"
                      : "pending";
              const segRatio = segCompleted || segState === "rejected" ? progress : 0;

              return (
                <li
                  key={node.id}
                  className="ds-dash-flow-step"
                  data-state={node.state}
                  style={{ animationDelay: `${80 + idx * 65}ms` }}
                  title={`${node.actorName} — ${node.roleLabel}${node.approvalDate ? ` (${formatDate(node.approvalDate)})` : ""}`}
                >
                  {hasNext ? (
                    <span
                      className="ds-dash-flow-connector-track"
                      data-state={segState}
                      aria-hidden="true"
                    >
                      <span
                        className="ds-dash-flow-connector-fill"
                        data-state={segState}
                        style={{ transform: `scaleX(${segRatio})` }}
                      />
                    </span>
                  ) : null}

                  <span className="ds-dash-flow-dot" data-state={node.state} aria-hidden="true">
                    {node.state === "done" ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : node.state === "rejected" ? (
                      <AlertCircle className="h-3.5 w-3.5" />
                    ) : node.state === "current" ? (
                      <Clock className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-xs font-bold">{idx + 1}</span>
                    )}
                  </span>

                  <span className="max-w-full truncate text-xs font-bold leading-[1.3] text-primary">
                    {node.actorName}
                  </span>
                  <span className="mt-0.5 max-w-full truncate text-xs font-medium leading-[1.3] text-secondary">
                    {node.roleLabel}
                  </span>
                  <span
                    className={`mt-1 inline-flex items-center whitespace-nowrap rounded-full px-2 py-[2px] text-xs font-bold tabular-nums ${FLOW_CAPTION_STATE_CLASSES[node.state]}`}
                  >
                    {getNodeCaption(node.state, node.approvalDate)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
