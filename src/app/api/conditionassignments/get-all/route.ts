import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Filters[statuscondition]",
  "Filters[statusconditions]",
  "Filters[isactive]",
  "Filters[scope]",
  "Filters[scopevalue]",
  "Filters[companyid]",
  "Filters[departmentid]",
  "Filters[idvalue]",
  "Filters[userid]",
  "Filters[usercurrent]",
] as const;

export async function GET(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.conditionGetAll}${query}`, { method: "GET" });
}
