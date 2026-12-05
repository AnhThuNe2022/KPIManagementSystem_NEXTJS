import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { proxyApiRequest, readJsonBody } from "@/server/api/proxy";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "Dữ liệu xuất đánh giá không hợp lệ." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const evaluation = record.Evaluation ?? record.evaluation;
  const formDefinitions = record.FormDefinitions ?? record.formDefinitions;

  if (!evaluation || typeof evaluation !== "object" || Array.isArray(evaluation)) {
    return NextResponse.json({ message: "Thiếu thông tin chi tiết bản đánh giá." }, { status: 400 });
  }
  if (!Array.isArray(formDefinitions)) {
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
