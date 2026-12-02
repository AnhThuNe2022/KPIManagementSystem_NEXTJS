import { NextResponse } from "next/server";
import { authenticate, AuthUpstreamError } from "@/features/auth/services/authenticate";
import type { LoginCredentials } from "@/features/auth/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Partial<LoginCredentials> | null;

    if (!body?.username?.trim() || !body.password) {
      return NextResponse.json(
        {
          message: "Vui lòng nhập tên đăng nhập và mật khẩu.",
        },
        { status: 400 }
      );
    }
    await authenticate({
      username: body.username.trim(),
      password: body.password,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthUpstreamError) {
      return NextResponse.json(
        {
          message: "Hệ thống đăng nhập đang tạm thời gián đoạn. Vui lòng thử lại sau.",
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        message: "Tên đăng nhập hoặc mật khẩu không chính xác.",
      },
      { status: 401 }
    );
  }
}