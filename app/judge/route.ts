import { NextResponse, type NextRequest } from "next/server";
import {
  judgeCookie,
  judgeDuration,
  startJudgeSession,
} from "../../lib/judge-session";

// Public evaluation entry. It grants the review workspace only, never admin access.
export async function GET(request: NextRequest) {
  try {
    const response = NextResponse.redirect(new URL("/", request.url), 303);
    response.cookies.set(judgeCookie, await startJudgeSession(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: judgeDuration,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return NextResponse.json(
      {
        error:
          "Judge access is temporarily unavailable. Please try again later.",
      },
      { status: 503 },
    );
  }
}
