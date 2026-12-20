import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE, signSession } from "@/lib/session";
import { getUserByEmail } from "@/lib/db";
import { isAuthorised } from "@/lib/auth";

export const runtime = "nodejs";

// One-click sign-in from SmartVoter (smartvoterpng.com). It posts a pass it
// signed with the shared SSO_SECRET: {sub, aud, exp, jti}. The pass is valid
// for 60 seconds and can be used once. Only an account this database already
// lists as an admin is signed in; nothing is created and no password is
// shared. Like Google sign-in, this skips the email code.
const AUDIENCE = "smartelectorates.com";
const ALLOWED_ORIGIN = "https://smartvoterpng.com";

// Passes already used, kept until they expire (single PM2 process).
const used = new Map<string, number>();

function baseOf(reqUrl: URL): string {
  return (process.env.APP_URL || reqUrl.origin).replace(/\/$/, "");
}

function check(token: string): string | null {
  const secret = process.env.SSO_SECRET;
  if (!secret || secret.length < 32) return null;
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined || !/^[0-9a-f]{64}$/.test(sig)) return null;
  const want = crypto.createHmac("sha256", secret).update(`lpv-sso.${payload}`).digest();
  if (!crypto.timingSafeEqual(want, Buffer.from(sig, "hex"))) return null;

  let claims: { sub?: unknown; aud?: unknown; exp?: unknown; jti?: unknown };
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== AUDIENCE) return null;
  if (typeof claims.exp !== "number" || claims.exp < now || claims.exp > now + 120) return null;
  if (typeof claims.jti !== "string" || claims.jti.length < 16) return null;
  if (typeof claims.sub !== "string" || !claims.sub) return null;

  for (const [k, exp] of used) if (exp < now) used.delete(k);
  if (used.has(claims.jti)) return null;
  used.set(claims.jti, claims.exp);
  return claims.sub;
}

export async function POST(req: Request) {
  const base = baseOf(new URL(req.url));
  const fail = () => NextResponse.redirect(`${base}/login?error=sso_failed`, 303);

  const origin = req.headers.get("origin");
  if (origin && origin !== ALLOWED_ORIGIN) return fail();

  let token = "";
  try {
    const form = await req.formData();
    const t = form.get("token");
    token = typeof t === "string" ? t : "";
  } catch {
    return fail();
  }
  const email = token ? check(token) : null;
  if (!email) return fail();

  const user = getUserByEmail(email);
  if (!user || !user.is_admin || !isAuthorised(user)) return fail();

  const res = NextResponse.redirect(`${base}/`, 303);
  res.cookies.set(SESSION_COOKIE_NAME, await signSession(user.email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
  return res;
}
