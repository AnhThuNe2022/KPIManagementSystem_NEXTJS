import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { forwardPasswordRecovery } from "@/server/api/passwordRecovery";

export async function POST(request: Request) {
  return forwardPasswordRecovery(request, BACKEND_PATHS.authForgotPassword);
}
