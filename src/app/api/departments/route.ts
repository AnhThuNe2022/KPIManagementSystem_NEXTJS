import { NextResponse } from "next/server";
import { BACKEND_PATHS } from "@/server/adapters/backendContracts";
import {
  assertProtectedMutation,
  parsePositiveIntId,
  proxyApiRequest,
  proxyJsonRequest,
  withNoStoreHeaders,
} from "@/server/api/proxy";

const SIGNED_INT_ID_RE = /^(?:0|-?[1-9]\d{0,11})$/;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const companyId = searchParams.get("companyid")?.trim() ?? "";
  const name = searchParams.get("name")?.trim() ?? "";
  const byUnitHrCompile = searchParams.get("byunithrcompile");
  const isActive = searchParams.get("isactive")?.trim().toLowerCase() ?? "";

  if (companyId && !SIGNED_INT_ID_RE.test(companyId)) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Invalid companyid" }, { status: 400 }),
    );
  }
  if (name.length > 200) {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Filter value is too long" }, { status: 400 }),
    );
  }
  if (isActive && isActive !== "true" && isActive !== "false") {
    return withNoStoreHeaders(
      NextResponse.json({ message: "Invalid isactive" }, { status: 400 }),
    );
  }

  const query = new URLSearchParams();
  if (byUnitHrCompile !== "false") {
    query.set("Filters[byunithrcompile]", "true");
  }
  if (companyId) query.set("Filters[companyid]", companyId);
  if (name) query.set("Filters[name]", name);
  if (isActive) query.set("Filters[isactive]", isActive);

  return proxyApiRequest(request, `${BACKEND_PATHS.departmentGetByFilter}?${query.toString()}`, {
    method: "GET",
  });
}

export function POST(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.departmentCreate, { method: "POST" });
}

export function PUT(request: Request) {
  return proxyJsonRequest(request, BACKEND_PATHS.departmentUpdate, { method: "PUT" });
}

export async function DELETE(request: Request) {
  const denied = await assertProtectedMutation(request, { methodOverride: "DELETE" });
  if (denied) return denied;

  const parsed = parsePositiveIntId(
    new URL(request.url).searchParams.get("id"),
    "Invalid department id",
  );
  if (!parsed.ok) return withNoStoreHeaders(parsed.response);
  return proxyApiRequest(request, BACKEND_PATHS.departmentDelete(parsed.id), {
    method: "DELETE",
  });
}
