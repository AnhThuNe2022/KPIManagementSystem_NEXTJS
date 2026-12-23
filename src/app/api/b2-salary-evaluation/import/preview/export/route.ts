import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  buildAllowedQuery,
  EXPORT_MAX_JSON_BYTES,
  proxyJsonRequest,
} from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = ["year", "sessionId"] as const;

export function POST(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyJsonRequest(request, `${BACKEND_PATHS.b2SalaryEvaluationImportPreviewExport}${query}`, {
    method: "POST",
    maxBytes: EXPORT_MAX_JSON_BYTES,
    responseType: "response",
  });
}
