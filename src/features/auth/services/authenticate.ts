import { cookies } from "next/headers";
import { appConfig } from "@/config/app";
import type {
  LoginCredentials,
  LoginResponse,
} from "@/features/auth/types";

export class AuthUpstreamError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthUpstreamError";
  }
}

export async function authenticate(
  credentials: LoginCredentials
): Promise<LoginResponse> {
  const apiUrl = process.env.AUTH_API_URL;

  if (!apiUrl) {
    throw new AuthUpstreamError(503, "API_URL_NOT_CONFIGURED");
  }

  const url = `${apiUrl.replace(/\/$/, "")}/auth/login`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        emailOrUserName: credentials.username,
        password: credentials.password,
      }),
      cache: "no-store",
    });
  } catch {
    throw new AuthUpstreamError(502, "AUTH_UPSTREAM_UNREACHABLE");
  }

  if (response.status >= 500) {
    throw new AuthUpstreamError(502, `AUTH_UPSTREAM_${response.status}`);
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error("INVALID_CREDENTIALS");
  }

  if (!data?.token) {
    throw new AuthUpstreamError(502, "INVALID_AUTH_RESPONSE");
  }

  const accessToken = data.token;

  const cookieStore = await cookies();

  // Token
  cookieStore.set(
    appConfig.authCookieName,
    accessToken,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    }
  );

  // User ID
  cookieStore.set(
    "auth_user_id",
    data.userId,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    }
  );

  // Roles
  cookieStore.set(
    "auth_roles",
    JSON.stringify(data.roles ?? []),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    }
  );

  // Username
  cookieStore.set(
    appConfig.userNameCookieName,
    credentials.username,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    }
  );

  return {
    accessToken,
    userId: data.userId,
    roles: data.roles ?? [],
  };
}