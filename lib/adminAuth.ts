import { NextRequest, NextResponse } from "next/server";

export function requireAdmin(request: NextRequest) {
  const expectedPassword = process.env.ADMIN_PASSWORD;

  if (!expectedPassword) {
    return NextResponse.json(
      {
        error:
          "Missing ADMIN_PASSWORD. Add ADMIN_PASSWORD to .env.local before using admin routes.",
      },
      { status: 500 }
    );
  }

  const providedPassword = request.headers.get("x-admin-password");

  if (providedPassword !== expectedPassword) {
    return NextResponse.json(
      { error: "Unauthorized admin request." },
      { status: 401 }
    );
  }

  return null;
}
