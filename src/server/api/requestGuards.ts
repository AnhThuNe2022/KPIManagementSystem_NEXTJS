import "server-only";
import { NextResponse } from "next/server";
import { POSITIVE_INT_ID_RE } from "@/server/adapters/backendContracts";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type ParsedIdResult =
  | { ok: true; id: string }
  | { ok: false; response: NextResponse };

export function isPositiveIntId(raw: string | null | undefined): boolean {
  const trimmed = raw?.trim() ?? "";
  return POSITIVE_INT_ID_RE.test(trimmed);
}

/** Kiểm tra ID là số nguyên dương (1, 2, 3...) để chặn giá trị rác hoặc bẻ path `..`. */
export function parsePositiveIntId(
  raw: string | null | undefined,
  message = "Invalid id",
): ParsedIdResult {
  const id = raw?.trim() ?? "";
  if (!POSITIVE_INT_ID_RE.test(id)) {
    return { ok: false, response: NextResponse.json({ message }, { status: 400 }) };
  }
  return { ok: true, id };
}

function toOrigin(value: string): string | null {
  try {
    const { origin } = new URL(value);
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(request: Request): Set<string> {
  const candidates = [request.url, ...(process.env.APP_ORIGIN ?? "").split(",")];
  return new Set(
    candidates.map((v) => toOrigin(v.trim())).filter((o): o is string => !!o),
  );
}

export function buildAllowedQuery(
  request: Request,
  allowedKeys: readonly string[],
  maxLength = 500,
): string {
  const params = new URL(request.url).searchParams;
  const query = new URLSearchParams();

  for (const key of allowedKeys) {
    for (const raw of params.getAll(key)) {
      const value = raw.trim().slice(0, maxLength);
      if (value) query.append(key, value);
    }
  }

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function isSameOriginMutation(request: Request, methodOverride?: string): boolean {
  if (SAFE_METHODS.has((methodOverride ?? request.method).toUpperCase())) return true;
  if (request.headers.get("sec-fetch-site")?.trim().toLowerCase() === "cross-site") return false;

  const source =
    request.headers.get("origin")?.trim() || request.headers.get("referer")?.trim();
  if (!source) return true;

  const origin = toOrigin(source);
  return !!origin && getAllowedOrigins(request).has(origin);
}
