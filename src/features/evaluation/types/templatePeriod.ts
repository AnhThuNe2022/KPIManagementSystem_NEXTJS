export type TemplatePeriodType = "None" | "Year" | "Month" | "HaftYear" | "Quarter" | string;

export interface TemplatePeriodItemDto {
  date: string;
  templatePeriodId: number;
  typePeriodHaftYear: number | null;
  quarter: number | null;
}

export interface TemplatePeriodGroupDto {
  periodType: number;
  periodTypeName: string;
  periods: TemplatePeriodItemDto[];
}

export interface EvaluationTypePeriodDto {
  evaluationTypeId: number;
  evaluationTypeCode: string;
  evaluationTypeName: string;
  periodTypes: TemplatePeriodGroupDto[];
}

export interface TemplatePeriodOption {
  templatePeriodId: string;
  evaluationTypeId: string;
  evaluationTypeName: string;
  periodType: TemplatePeriodType;
  periodTypeName: string;
  year: string;
  month: string;
  quarter: string;
  halfYear: string;
  status: string;
  name: string;
}
