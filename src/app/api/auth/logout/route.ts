import { NextResponse } from "next/server";
import { clearAllAuthCookies } from "@/server/api/cookies";
import { isSameOriginMutation, withNoStoreHeaders } from "@/server/api/proxy";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request, "POST")) {
    return withNoStoreHeaders(NextResponse.json({ message: "Invalid origin" }, { status: 403 }));
  }
  const response = withNoStoreHeaders(NextResponse.json({ ok: true }, { status: 200 }));
  clearAllAuthCookies(response, request);
  return response;
}
