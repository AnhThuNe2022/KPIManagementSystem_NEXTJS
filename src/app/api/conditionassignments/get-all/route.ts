import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Filters[statuscondition]",
  "Filters[isactive]",
  "Filters[scope]",
  "Filters[companyid]",
  "Filters[departmentid]",
  "Filters[userid]",
] as const;

export async function GET(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.conditionGetAll}${query}`, { method: "GET" });
}
