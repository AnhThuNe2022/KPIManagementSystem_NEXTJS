import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, withNoStoreHeaders } from "@/server/api/proxy";

const SESSION_ID_RE = /^[a-f0-9-]{8,64}$/i;

export async function DELETE(
  request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  const sessionId = (await context.params).sessionId?.trim() ?? "";
  if (!SESSION_ID_RE.test(sessionId)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Mã phiên import không hợp lệ." }, { status: 400 }),
    );
  }
  return proxyApiRequest(
    request,
    BACKEND_PATHS.b2SalaryEvaluationImportPreviewSession(sessionId),
    { method: "DELETE" },
  );
}
