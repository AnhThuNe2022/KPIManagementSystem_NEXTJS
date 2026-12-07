import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { EXPORT_MAX_JSON_BYTES, parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

const MAX_EXPORT_ROWS = 5000;

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { maxBytes: EXPORT_MAX_JSON_BYTES });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!Array.isArray(body) || body.length === 0 || body.length > MAX_EXPORT_ROWS) {
    return NextResponse.json({ message: "Dữ liệu xuất thống kê không hợp lệ." }, { status: 400 });
  }
  return proxyApiRequest(request, BACKEND_PATHS.exportEvaluationStatus, {
    method: "POST",
    body: JSON.stringify(body),
    responseType: "response",
  });
}
