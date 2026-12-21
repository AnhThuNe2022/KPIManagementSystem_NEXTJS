import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import { apiClient } from "@/server/api/client";
import { ApiError, getApiErrorStatus } from "@/server/api/errors";
import {
  buildSafeUpstreamErrorResponse,
  parseProtectedJsonBody,
  proxyApiRequest,
  withNoStoreHeaders,
} from "@/server/api/proxy";

const MAX_EXPORT_IDS = 500;

interface EvaluationWithDefRecord {
  evaluationDTO?: { id?: number };
  id?: number;
}

export async function exportEvaluationZip(
  request: Request,
  endpoint: typeof BACKEND_PATHS.evaluationDefByIds | typeof BACKEND_PATHS.b2SalaryEvaluationDefByIds,
) {
  const parsed = await parseProtectedJsonBody(request, { methodOverride: "POST" });
  if (!parsed.ok) return parsed.response;
  const { body } = parsed;

  if (!Array.isArray(body) || body.length === 0) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Danh sách ID đánh giá không hợp lệ." }, { status: 400 }),
    );
  }

  const uniqueIds = Array.from(new Set(body.map(Number)));
  if (uniqueIds.length > MAX_EXPORT_IDS) {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: `Chỉ hỗ trợ xuất tối đa ${MAX_EXPORT_IDS} hồ sơ mỗi lần.` },
        { status: 400 },
      ),
    );
  }
  if (uniqueIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "ID đánh giá phải là số nguyên dương." }, { status: 400 }),
    );
  }

  let records: EvaluationWithDefRecord[];
  try {
    const raw = await apiClient<unknown>(endpoint, {
      method: "POST",
      body: JSON.stringify(uniqueIds),
      signal: request.signal,
    });
    records = Array.isArray(raw) ? (raw as EvaluationWithDefRecord[]) : [];
  } catch (error) {
    if (error instanceof ApiError) {
      return buildSafeUpstreamErrorResponse(
        error,
        "Chưa xuất được file ZIP. Hệ thống máy chủ đang gặp sự cố.",
        "Chưa xuất được file ZIP.",
      );
    }
    const status = getApiErrorStatus(error);
    return withNoStoreHeaders(
      NextResponse.json(
        { message: status === 401 ? "Unauthorized" : "Chưa xuất được file ZIP." },
        { status },
      ),
    );
  }

  const receivedIds = new Set(
    records
      .map((item) => Number(item?.evaluationDTO?.id ?? item?.id))
      .filter((id) => Number.isSafeInteger(id) && id > 0),
  );
  if (records.length !== uniqueIds.length || uniqueIds.some((id) => !receivedIds.has(id))) {
    return withNoStoreHeaders(
      NextResponse.json(
        { message: "Dữ liệu hồ sơ trả về chưa đầy đủ để xuất file ZIP." },
        { status: 502 },
      ),
    );
  }

  return proxyApiRequest(request, BACKEND_PATHS.exportEvaluationZip, {
    method: "POST",
    body: JSON.stringify(records),
    responseType: "response",
  });
}
