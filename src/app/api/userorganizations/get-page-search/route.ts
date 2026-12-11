import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyJsonRequest } from "@/server/api/proxy";

export function POST(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.userOrgGetPageSearch, {
    method: "POST",
  });
}
