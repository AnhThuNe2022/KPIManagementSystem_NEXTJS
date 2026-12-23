"use client";

import React from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { AppButton, PageFrame, PageHeader } from "@/components/ds";
import { useStatisticalData } from "../hooks/useStatisticalData";
import { ScoreRankCard } from "./ScoreRankCard";
import { StatisticalFilterBar } from "./StatisticalFilterBar";
import { StatisticalKpiStrip } from "./StatisticalKpiStrip";
import { StatusProgressCard } from "./StatusProgressCard";
import { TopEmployeeLeaderboard } from "./TopEmployeeLeaderboard";

export function HrStatisticalView() {
  const vm = useStatisticalData();

  return (
    <PageFrame>
      <PageHeader
        artwork="summary"
        title="Thống kê & Xếp hạng KPI"
        contextMeta={vm.subtitle || undefined}
        icon={<BarChart3 className="h-6 w-6" />}
        actions={
          <AppButton
            label="Làm mới"
            variant="secondary"
            size="md"
            icon={<RefreshCw className={`h-4 w-4 ${vm.anyBusy ? "animate-spin" : ""}`} />}
            isDisabled={vm.anyBusy}
            onClick={vm.onRefresh}
          />
        }
      />

      <StatisticalFilterBar
        typeOptions={vm.typeOptions}
        periodOptions={vm.periodOptions}
        companyOptions={vm.companyOptions}
        selectedTypeId={vm.selectedTypeId}
        selectedPeriodId={vm.selectedPeriodId}
        selectedCompanyIds={vm.selectedCompanyIds}
        selectedTypeName={vm.selectedType?.name}
        lookupBusy={vm.lookupBusy}
        periodsBusy={vm.periodsBusy}
        companiesBusy={vm.kpiBusy}
        isDefaultFilterState={vm.isDefaultFilterState}
        noOpenPeriods={vm.noOpenPeriods}
        errorMessage={vm.lookupError || vm.statsError}
        onTypeChange={vm.onTypeChange}
        onPeriodChange={vm.onPeriodChange}
        onCompanyIdsChange={vm.onCompanyIdsChange}
        onReset={vm.onResetFilters}
        onRetry={vm.onRefresh}
      />

      <StatisticalKpiStrip
        loading={vm.kpiBusy}
        summary={vm.kpiSummary}
        totalSpark={vm.totalSpark}
        doneSpark={vm.doneSpark}
        rejectedSpark={vm.rejectedSpark}
        scoreSpark={vm.scoreSpark}
      />

      {/* Container-Query Responsive 2-Column Charts Deck */}
      <div className="@container w-full min-w-0">
        <div className="grid grid-cols-1 items-stretch gap-4 @[1080px]:grid-cols-2">
          <StatusProgressCard
            loading={vm.kpiBusy}
            totalCount={vm.kpiSummary.statusTotal}
            categories={vm.statusChartCategories}
            companySeries={vm.statusSeries}
            rawRows={vm.filteredStatusRows}
            scopedCompanies={vm.scopedCompanies}
            companyMap={vm.companyMap}
            companyColorMap={vm.companyColorMap}
            resetKey={vm.childResetKey}
            exportState={vm.exportStatusState}
            onExport={vm.onExportStatus}
          />
          <ScoreRankCard
            loading={vm.kpiBusy}
            overallTotal={vm.kpiSummary.scoreTotal}
            rankedTotal={vm.kpiSummary.rankedTotal}
            categories={vm.scoreChartCategories}
            companySeries={vm.scoreSeries}
            rawRows={vm.filteredScoreRows}
            scopedCompanies={vm.scopedCompanies}
            companyMap={vm.companyMap}
            companyColorMap={vm.companyColorMap}
            resetKey={vm.childResetKey}
            exportState={vm.exportScoreState}
            onExport={vm.onExportScore}
          />
        </div>
      </div>

      <TopEmployeeLeaderboard
        loading={vm.leaderboardLoading}
        updating={vm.topUpdating}
        employees={vm.rankedTopEmployees}
        selectedCompanyCount={vm.selectedCompanyIds.length}
        companyColorMap={vm.companyColorMap}
        resetKey={vm.childResetKey}
      />
    </PageFrame>
  );
}
