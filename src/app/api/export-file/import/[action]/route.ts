import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  EXPORT_MAX_JSON_BYTES,
  proxyFormDataRequest,
  proxyJsonRequest,
} from "@/server/api/proxy";

const VALIDATE_ENDPOINTS: Record<string, string> = {
  validate: BACKEND_PATHS.importEmployeeValidate,
  "validate-update-systemcode": BACKEND_PATHS.importEmployeeValidateSystemCode,
};

const CONFIRM_ENDPOINTS: Record<string, string> = {
  confirm: BACKEND_PATHS.importEmployeeConfirm,
  "confirm-update-systemcode": BACKEND_PATHS.importEmployeeConfirmSystemCode,
};

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  const action = (await context.params).action.trim().toLowerCase();

  const validateEndpoint = VALIDATE_ENDPOINTS[action];
  if (validateEndpoint) {
    return proxyFormDataRequest(request, validateEndpoint);
  }

  const confirmEndpoint = CONFIRM_ENDPOINTS[action];
  if (confirmEndpoint) {
    return proxyJsonRequest(request, confirmEndpoint, {
      method: "POST",
      maxBytes: EXPORT_MAX_JSON_BYTES,
    });
  }

  return NextResponse.json({ message: "Unsupported import action" }, { status: 404 });
}
