import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest } from "@/server/api/proxy";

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
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams();

  for (const key of ALLOWED_QUERY_KEYS) {
    const value = (params.get(key) ?? params.get(key.toLowerCase()))?.trim();
    if (value) query.set(key, value);
  }

  const search = query.toString();
  const endpoint = search ? `${BACKEND_PATHS.backgroundJobs}?${search}` : BACKEND_PATHS.backgroundJobs;
  return proxyApiRequest(request, endpoint, { method: "GET" });
}
