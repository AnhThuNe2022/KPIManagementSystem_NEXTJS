export type EvaluationTimelineState = "Past" | "Current" | "Future" | string;

export interface EvaluationTimelineStepDto {
  id?: number | null;
  level: number;
  status?: string | null;
  displayStatus?: string | null;
  evaluationId?: number | null;
  templateLevelId: number;
  userId?: string | null;
  userName: string;
  fullName?: string | null;
  message: string;
  systemCode: string;
  actionStatus: string;
  timelineType: number | string;
  approvalDate?: string | null;
  isApprove: boolean;
  isAllUserApproveRequired?: boolean | null;
}

export interface EvaluationTimelineSummaryDto {
  totalSteps: number;
  completedSteps: number;
  evaluationTimelineDTOs: EvaluationTimelineStepDto[];
}
