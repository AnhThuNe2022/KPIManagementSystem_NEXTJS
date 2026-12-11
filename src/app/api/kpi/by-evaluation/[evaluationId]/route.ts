import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { parsePositiveIntId, proxyApiRequest } from "@/server/api/proxy";

export async function GET(
  request: Request,
  context: { params: Promise<{ evaluationId: string }> },
) {
  const { evaluationId } = await context.params;
  const parsed = parsePositiveIntId(evaluationId, "Invalid evaluationId");
  if (!parsed.ok) return parsed.response;

  return proxyApiRequest(request, BACKEND_PATHS.kpiStepsByEvaluation(parsed.id), {
    method: "GET",
  });
}
