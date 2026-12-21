import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Year",
  "Month",
  "CompanyId",
  "DepartmentId",
  "Keyword",
] as const;

export function GET(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.b2SalaryEvaluationSummaryExport}${query}`, {
    method: "GET",
    responseType: "response",
  });
}
