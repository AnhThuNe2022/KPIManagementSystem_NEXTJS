import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyApiRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = [
  "Page",
  "PageSize",
  "Status",
  "JobType",
  "Keyword",
  "FromDate",
  "ToDate",
] as const;

export async function GET(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyApiRequest(request, `${BACKEND_PATHS.backgroundJobs}${query}`, { method: "GET" });
}
