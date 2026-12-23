import { notFound } from "next/navigation";
import { SummaryListDetailView } from "@/features/summary/components/SummaryListDetailView";
import { isValidSummaryMode, type SummaryScreenType } from "@/features/summary/types";

export default async function SummaryListDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string; periodId: string; companyId: string }>;
  searchParams: Promise<{ typeScreen?: string | string[] }>;
}) {
  const [{ mode, periodId: rawPeriodId, companyId: rawCompanyId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const periodId = Number(rawPeriodId);
  const companyId = Number(rawCompanyId);

  if (
    !isValidSummaryMode(mode) ||
    !Number.isInteger(periodId) ||
    periodId < 1 ||
    !Number.isInteger(companyId) ||
    (companyId < 1 && companyId !== -1)
  ) {
    notFound();
  }

  const rawTypeScreen = Array.isArray(query.typeScreen) ? query.typeScreen[0] : query.typeScreen;
  const typeScreen: SummaryScreenType =
    rawTypeScreen === "HistorySummary" ? "HistorySummary" : "Summary";

  return (
    <SummaryListDetailView
      mode={mode}
      periodId={periodId}
      companyId={companyId}
      typeScreen={typeScreen}
    />
  );
}
