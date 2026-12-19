import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  EXPORT_MAX_JSON_BYTES,
  proxyFormDataRequest,
  proxyJsonRequest,
  withNoStoreHeaders,
} from "@/server/api/proxy";

const VALIDATE_ENDPOINTS = new Map<string, string>([
  ["validate", BACKEND_PATHS.importEmployeeValidate],
  ["validate-update-systemcode", BACKEND_PATHS.importEmployeeValidateSystemCode],
]);

const CONFIRM_ENDPOINTS = new Map<string, string>([
  ["confirm", BACKEND_PATHS.importEmployeeConfirm],
  ["confirm-update-systemcode", BACKEND_PATHS.importEmployeeConfirmSystemCode],
]);

const ALLOWED_IMPORT_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  const action = (await context.params).action.trim().toLowerCase();

  const validateEndpoint = VALIDATE_ENDPOINTS.get(action);
  if (validateEndpoint) {
    return proxyFormDataRequest(request, validateEndpoint, {
      allowedExtensions: ALLOWED_IMPORT_EXTENSIONS,
      maxFiles: 1,
    });
  }

  const confirmEndpoint = CONFIRM_ENDPOINTS.get(action);
  if (confirmEndpoint) {
    return proxyJsonRequest(request, confirmEndpoint, {
      method: "POST",
      maxBytes: EXPORT_MAX_JSON_BYTES,
    });
  }

  return withNoStoreHeaders(
    NextResponse.json({ message: "Unsupported import action" }, { status: 404 }),
  );
}
