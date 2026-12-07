import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, proxyJsonRequest } from "@/server/api/proxy";

export function GET(request: Request) {
  return proxyApiRequest(request, BACKEND_PATHS.periodGetAll, { method: "GET" });
}

export function POST(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.periodGetAll, { method: "POST" });
}
