import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  assertProtectedMutation,
  buildAllowedQuery,
  proxyApiRequest,
  proxyFormDataRequest,
} from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = ["year", "sessionId", "selectedRows"] as const;

export async function POST(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS, 20000);
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("multipart/form-data")) {
    return proxyFormDataRequest(
      request,
      `${BACKEND_PATHS.b2SalaryEvaluationImportConfirm}${query}`,
      { method: "POST" },
    );
  }

  const denied = await assertProtectedMutation(request, { methodOverride: "POST" });
  if (denied) return denied;

  return proxyApiRequest(request, `${BACKEND_PATHS.b2SalaryEvaluationImportConfirm}${query}`, {
    method: "POST",
  });
}
