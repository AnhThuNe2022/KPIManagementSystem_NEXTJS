import type { Metadata } from "next";
import { EmployeeImportView } from "@/features/user/components/EmployeeImportView";
import { parseImportModeParam } from "@/features/user/utils/employeeImportNormalizer";

export const metadata: Metadata = {
  title: "Import nhân viên từ Excel | Đèo Cả KPI",
  description: "Tải lên, kiểm tra hợp lệ và nhập hàng loạt danh sách nhân sự từ Excel.",
};

export default async function EmployeesImportPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const initialMode = parseImportModeParam(params.mode);
  return <EmployeeImportView initialMode={initialMode} />;
}
