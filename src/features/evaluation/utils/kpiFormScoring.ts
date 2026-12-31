import type { KPIEvaluationDto, KPIEvaluationItemDto } from "../types";

export const evalNumberFmt = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 2,
});

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeSelfItemScore(
  item: Pick<KPIEvaluationItemDto, "weight">,
  actualValue: number | null | undefined,
): number {
  if (actualValue == null || !Number.isFinite(actualValue) || item.weight == null) {
    return 0;
  }
  return round2((actualValue * item.weight) / 100);
}

export function computeManagerItemScore(item: KPIEvaluationItemDto): number {
  if (item.managerScore != null && Number.isFinite(item.managerScore)) {
    return item.managerScore;
  }
  if (item.managerActualValue != null && Number.isFinite(item.managerActualValue) && item.weight != null) {
    return round2((item.managerActualValue * item.weight) / 100);
  }
  return 0;
}

function groupByIndicator(items: KPIEvaluationItemDto[]): Map<number, KPIEvaluationItemDto[]> {
  const byIndicator = new Map<number, KPIEvaluationItemDto[]>();
  for (const item of items) {
    const list = byIndicator.get(item.kpiIndicatorId) ?? [];
    list.push(item);
    byIndicator.set(item.kpiIndicatorId, list);
  }
  return byIndicator;
}

/** Deduped per `kpiIndicatorId` so multi-reviewer items never double-count employee self-scores. */
export function computeSelfTotalScore(evaluation: KPIEvaluationDto): number {
  const byIndicator = groupByIndicator(evaluation.items ?? []);
  let hasAnyScore = false;
  let total = 0;

  for (const group of byIndicator.values()) {
    const picked =
      group.find((i) => i.isRoleEditMyself) ??
      group.find((i) => i.actualValue != null && Number.isFinite(i.actualValue)) ??
      group.find((i) => i.score != null && Number.isFinite(i.score) && i.score !== 0) ??
      group.find((i) => i.score != null && Number.isFinite(i.score)) ??
      group[0];
    if (picked?.score != null && Number.isFinite(picked.score)) {
      hasAnyScore = true;
      total += picked.score;
    }
  }

  if (!hasAnyScore && evaluation.totalScore != null && Number.isFinite(evaluation.totalScore)) {
    return round2(evaluation.totalScore);
  }
  return round2(total);
}

/**
 * Computes manager total deduped by `kpiIndicatorId`.
 * During active manager review (`isRoleEdit`), follows the editable reviewer live;
 * in multi-manager read-only mode, averages scores per indicator.
 */
export function computeManagerTotalScore(evaluation: KPIEvaluationDto): number {
  const byIndicator = groupByIndicator(evaluation.items ?? []);
  let total = 0;

  for (const group of byIndicator.values()) {
    const editableItem = group.find((i) => i.isRoleEdit);
    if (editableItem) {
      total += computeManagerItemScore(editableItem);
      continue;
    }

    const scored = group.filter(
      (i) =>
        (i.managerScore != null && Number.isFinite(i.managerScore)) ||
        (i.managerActualValue != null && Number.isFinite(i.managerActualValue)),
    );
    if (scored.length > 0) {
      const avg = scored.reduce((sum, item) => sum + computeManagerItemScore(item), 0) / scored.length;
      total += avg;
    }
  }

  return round2(total);
}

export function evaluationScore(evaluation: KPIEvaluationDto, mode: "self" | "manager"): number {
  return mode === "manager"
    ? computeManagerTotalScore(evaluation)
    : computeSelfTotalScore(evaluation);
}
