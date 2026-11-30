import { NextResponse } from "next/server";
import { appConfig } from "@/config/app";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(appConfig.authCookieName, "", options);
  response.cookies.set("auth_user_id", "", options);
  response.cookies.set("auth_roles", "", options);
  response.cookies.set(appConfig.userNameCookieName, "", options);
  return response;
}
