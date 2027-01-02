import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isJudgeSession, judgeCookie } from "./lib/judge-session";

export async function middleware(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/" &&
    request.nextUrl.searchParams.get("mode") === "judge"
  )
    return NextResponse.redirect(new URL("/judge", request.url));
  let response = NextResponse.next({ request });
  response.headers.set("Cache-Control", "private, no-store");
  if (await isJudgeSession(request.cookies.get(judgeCookie)?.value))
    return response;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const auth = createServerClient(url, key, {
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(12000) }),
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values, headers) => {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([name, value]) =>
            response.headers.set(name, value),
          );
          response.headers.set("Cache-Control", "private, no-store");
        },
      },
    });
    try {
      const { data, error } = await auth.auth.getUser();
      if (!error && data.user) return response;
    } catch {
      /* A failed check never grants access. */
    }
  }
  const denied = request.nextUrl.pathname.startsWith("/api/")
    ? NextResponse.json(
        { error: "Sign in or use judge access to review a request." },
        { status: 401 },
      )
    : NextResponse.redirect(new URL("/login", request.url));
  response.cookies.getAll().forEach((cookie) => denied.cookies.set(cookie));
  denied.headers.set("Cache-Control", "private, no-store");
  return denied;
}
export const config = { matcher: ["/", "/api/review"] };
