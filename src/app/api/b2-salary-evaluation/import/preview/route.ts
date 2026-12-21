import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { buildAllowedQuery, proxyFormDataRequest } from "@/server/api/proxy";

const ALLOWED_QUERY_KEYS = ["year"] as const;

export function POST(request: Request) {
  const query = buildAllowedQuery(request, ALLOWED_QUERY_KEYS);
  return proxyFormDataRequest(request, `${BACKEND_PATHS.b2SalaryEvaluationImportPreview}${query}`);
}
