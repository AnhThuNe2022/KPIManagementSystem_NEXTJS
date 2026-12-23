import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyJsonRequest } from "@/server/api/proxy";

export function PUT(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.b2SalaryEvaluationEmployeeMonths, {
    method: "PUT",
  });
}
