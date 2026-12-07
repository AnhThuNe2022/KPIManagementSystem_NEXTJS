import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { EXPORT_MAX_JSON_BYTES, proxyJsonRequest } from "@/server/api/proxy";

export function POST(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.exportSummaryEvaluation, {
    method: "POST",
    defaultBody: [],
    responseType: "response",
    maxBytes: EXPORT_MAX_JSON_BYTES,
  });
}
