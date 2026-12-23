"use client";

import React from "react";
import { InlineErrorBanner, PageFrame } from "@/components/ds";
import { useDashboardData } from "../hooks/useDashboardData";
import { DashboardApprovalFlowCard } from "./DashboardApprovalFlowCard";
import { DashboardLeaderboardCard } from "./DashboardLeaderboardCard";
import { DashboardNotificationsCard } from "./DashboardNotificationsCard";
import { DashboardPersonalCard } from "./DashboardPersonalCard";
import { DashboardScoreDistributionCard } from "./DashboardScoreDistributionCard";
import { DashboardTopBar } from "./DashboardTopBar";

export function DashboardView() {
  const vm = useDashboardData();

  return (
    <PageFrame>
      <DashboardTopBar data={vm} />
      {vm.myError && <InlineErrorBanner message={vm.myError} onRetry={vm.onRefresh} />}
      <div className="ds-dash-overview grid grid-cols-1 items-stretch gap-4 min-[1181px]:grid-cols-[minmax(0,1.78fr)_minmax(348px,1fr)]">
        <div className="contents min-[1181px]:flex min-[1181px]:min-w-0 min-[1181px]:flex-col min-[1181px]:gap-4">
          <DashboardLeaderboardCard
            loading={vm.leaderboardBusy}
            updating={vm.topUpdating}
            restricted={vm.statsRestricted}
            periodName={vm.selectedPeriod?.name ?? ""}
            entries={vm.leaderboardEntries}
            analytics={vm.leaderboardAnalytics}
            companyStandings={vm.companyStandings}
            companyOptions={vm.companyOptions}
            selectedCompanyId={vm.selectedCompanyId}
            hideZeroScores={vm.hideZeroScores}
            onCompanyChange={vm.onCompanyChange}
            onToggleHideZero={vm.onToggleHideZero}
            onSelectCompanyStanding={vm.onToggleCompany}
          />

          <DashboardApprovalFlowCard
            loading={vm.myBusy}
            flowBusy={vm.flowBusy}
            flow={vm.latestFlow}
            recentEvaluations={vm.mySummary.recent}
            onSelectEval={vm.onSelectFlowEval}
          />
        </div>

        <aside
          className="contents min-[1181px]:flex min-[1181px]:min-w-0 min-[1181px]:flex-col min-[1181px]:gap-4 min-[1181px]:[&>:last-child]:flex-auto max-[1180px]:[&>:first-child]:-order-1"
          aria-label="Hồ sơ cá nhân, toàn cảnh kỳ và thông báo"
        >
          <DashboardPersonalCard
            loading={vm.myBusy}
            historyLoading={vm.myHistoryBusy}
            periodName={vm.selectedPeriod?.name ?? ""}
            mySummary={vm.mySummary}
            myScoreHistory={vm.myScoreHistory}
            myTopEntry={vm.myTopEntry}
            leaderboardEntries={vm.leaderboardEntries}
            leaderboardAnalytics={vm.leaderboardAnalytics}
            actionItems={vm.actionItems}
            errorMessage={vm.myError}
          />

          <DashboardScoreDistributionCard
            loading={vm.statsBusy}
            restricted={vm.statsRestricted}
            kpiSummary={vm.kpiSummary}
            statusToneCounts={vm.statusToneCounts}
            tiers={vm.scoreTiers}
            totalCount={vm.kpiSummary.scoreTotal}
          />

          <DashboardNotificationsCard
            loading={vm.notificationsBusy}
            notifications={vm.recentNotifications}
            unreadCount={vm.unreadNotificationsCount}
            onMarkRead={vm.onMarkNotificationRead}
          />
        </aside>
      </div>
    </PageFrame>
  );
}
