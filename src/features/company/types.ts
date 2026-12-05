export interface CompanyDto {
  id: number;
  companyName: string;
  companyCode?: string | null;
  shortName?: string | null;
  isActive?: boolean | null;
}
