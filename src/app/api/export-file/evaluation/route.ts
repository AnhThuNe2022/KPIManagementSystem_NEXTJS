import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { EXPORT_MAX_JSON_BYTES, parseProtectedJsonBody, proxyApiRequest } from "@/server/api/proxy";

const MAX_FORM_DEFINITIONS = 500;

export async function POST(request: Request) {
  const parsed = await parseProtectedJsonBody(request, { maxBytes: EXPORT_MAX_JSON_BYTES });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "Dữ liệu xuất đánh giá không hợp lệ." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const evaluation = record.Evaluation ?? record.evaluation;
  const formDefinitions = record.FormDefinitions ?? record.formDefinitions;

  if (!evaluation || typeof evaluation !== "object" || Array.isArray(evaluation)) {
    return NextResponse.json({ message: "Thiếu thông tin chi tiết bản đánh giá." }, { status: 400 });
  }
  if (!Array.isArray(formDefinitions) || formDefinitions.length > MAX_FORM_DEFINITIONS) {
    return NextResponse.json({ message: "Thiếu danh sách định nghĩa biểu mẫu." }, { status: 400 });
  }

  return proxyApiRequest(request, BACKEND_PATHS.exportEvaluation, {
    method: "POST",
    body: JSON.stringify({
      Evaluation: evaluation,
      FormDefinitions: formDefinitions,
    }),
    responseType: "response",
  });
}
