import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

export function GET(request: Request) {
  return proxyApiRequest(request, BACKEND_PATHS.b2SalaryEvaluationRules, {
    method: "GET",
  });
}
