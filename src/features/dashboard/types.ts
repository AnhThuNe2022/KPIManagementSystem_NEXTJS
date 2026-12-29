import type { EvaluationDto } from "@/features/evaluation/types";
import type { RankedTopEmployee, ResolvedCompanyMeta } from "@/features/statistics/types";

export type DashboardLeaderboardTab = "individual" | "company";

export interface DashboardCompanyStanding {
  company: ResolvedCompanyMeta;
  total: number;
  doneCount: number;
  completionPct: number;
  excellentCount: number;
}

export interface DashboardScoreTierItem {
  key: string;
  label: string;
  count: number;
  sharePct: number;
  barPct: number;
  tone: "green" | "blue" | "orange" | "red" | "neutral";
}

export interface DashboardPersonalSummary {
  total: number;
  doneCount: number;
  waitingCount: number;
  draftCount: number;
  rejectedCount: number;
  completionPct: number;
  latest: EvaluationDto | null;
  recent: EvaluationDto[];
}

interface DashboardPersonalScorePoint {
  label: string;
  shortLabel: string;
  score: number;
}

export interface DashboardPersonalScoreHistory {
  points: DashboardPersonalScorePoint[];
  latestScore: number | null;
}

export interface DashboardPeriodCountdown {
  label: string;
  tone: "blue" | "orange" | "neutral";
}

export interface DashboardLeaderboardEntry extends RankedTopEmployee {
  isCurrentUser: boolean;
  deltaFromLeader: number;
}

export type DashboardActionKind = "rejected" | "draft" | "manager_pending" | "hr_pending";

export interface DashboardActionItem {
  id: string;
  kind: DashboardActionKind;
  tone: "red" | "blue" | "orange" | "purple";
  title: string;
  subtitle: string;
  count: number;
  ctaLabel: string;
  href: string;
}

export type DashboardApprovalNodeState = "done" | "current" | "pending" | "rejected";

export interface DashboardApprovalNode {
  id: string;
  actorName: string;
  roleLabel: string;
  state: DashboardApprovalNodeState;
  approvalDate?: string | null;
}

export interface DashboardLatestFlowSummary {
  evaluationId: number;
  title: string;
  period: string;
  status: string;
  displayStatus?: string | null;
  submitDate?: string | null;
  href: string;
  editable: boolean;
  completedSteps: number;
  totalSteps: number;
  progressPct: number;
  nodes: DashboardApprovalNode[];
}
