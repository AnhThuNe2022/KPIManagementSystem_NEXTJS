import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Year",
  "CompanyId",
  "DepartmentId",
  "Keyword",
  "Page",
  "PageSize",
] as const;

export function GET(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.b2SalaryEvaluationExport}${query}`, {
    method: "GET",
    responseType: "response",
  });
}
