import { NextResponse, type NextRequest } from "next/server";
import { GUEST_EMAIL, SESSION_COOKIE_NAME, verifySession } from "@/lib/session";

// Next 16 renamed the "middleware" convention to "proxy" (same functionality).
// Runs on the Edge runtime — only Web Crypto is available here, which is
// exactly what verifySession() uses. No DB access here; the signed cookie is
// validated statelessly.
// The data is confidential: only sign-in and password-recovery pages/APIs are
// public. Everything else, including the landing and about pages, needs a
// session. Registration, guest access and online payment are closed; the
// Node-side guards in lib/auth.ts also check the user is authorised in the DB.
//
// Direct sign-in is CLOSED for everyone: password, email code, Google,
// password reset and email verification are refused here, before any route
// code runs, whether or not the caller has a session. The only way in is the
// one-click link from SmartVoter (/api/auth/sso, admin account only).
const PUBLIC_EXACT: string[] = [];
const PUBLIC_PREFIXES = [
  "/login",
  "/api/auth/sso",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/config",
  "/api/stripe/webhook",
];
const CLOSED_PREFIXES = [
  "/api/auth/login",
  "/api/auth/verify-otp",
  "/api/auth/google",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/verify-email",
  "/api/auth/guest",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/register",
];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const under = (p: string) => pathname === p || pathname.startsWith(p + "/");

  if (CLOSED_PREFIXES.some(under)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign-in is closed." }, { status: 403 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (
    PUBLIC_EXACT.includes(pathname) ||
    PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))
  ) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySession(cookie);
  if (session && session.email !== GUEST_EMAIL) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("next", pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

// Everything except Next internals and static image assets is gated. The
// PUBLIC_PREFIXES check above lets the auth pages/APIs through.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
