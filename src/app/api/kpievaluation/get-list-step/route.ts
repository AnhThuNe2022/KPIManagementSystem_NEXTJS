import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export function GET(request: Request) {
  const parsed = parsePositiveIntId(
    new URL(request.url).searchParams.get("id"),
    "Invalid evaluation ID",
  );
  if (!parsed.ok) return parsed.response;
  return proxyApiRequest(
    request,
    `${BACKEND_PATHS.evaluationGetListStep}?id=${encodeURIComponent(parsed.id)}`,
    { method: "GET" },
  );
}
