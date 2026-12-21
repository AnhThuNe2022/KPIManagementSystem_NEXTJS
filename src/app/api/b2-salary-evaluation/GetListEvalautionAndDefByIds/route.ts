import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { exportEvaluationZip } from "@/server/api/exportEvaluationZip";

export function POST(request: Request) {
  return exportEvaluationZip(request, BACKEND_PATHS.b2SalaryEvaluationDefByIds);
}
