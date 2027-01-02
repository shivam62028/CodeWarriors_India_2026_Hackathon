import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isJudgeSession, judgeCookie } from "../../../lib/judge-session";

export async function GET() {
  const store = await cookies();
  return NextResponse.json(
    { judge: await isJudgeSession(store.get(judgeCookie)?.value) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  const response = NextResponse.json({ ok: true });
  response.cookies.set(judgeCookie, "", {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
