import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { getElectorateBySlug } from "@/lib/data-loader";
import { getSetup, saveSetup, type SetupCandidate } from "@/lib/sim-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

// The candidate names and home tribal groups for one electorate.
export async function GET(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("electorate") ?? "";
  if (!getElectorateBySlug(slug)) return NextResponse.json({ error: "Unknown electorate" }, { status: 400 });
  return NextResponse.json({ candidates: getSetup(user.id, slug) ?? [] }, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  let body: { electorate?: unknown; candidates?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const slug = typeof body.electorate === "string" ? body.electorate : "";
  if (!getElectorateBySlug(slug)) return NextResponse.json({ error: "Unknown electorate" }, { status: 400 });
  if (!Array.isArray(body.candidates) || body.candidates.length > 50) {
    return NextResponse.json({ error: "Invalid candidates" }, { status: 400 });
  }
  const candidates: SetupCandidate[] = body.candidates.map((c) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return {
      name: typeof o.name === "string" ? o.name.slice(0, 120) : "",
      homeGroup: typeof o.homeGroup === "string" ? o.homeGroup.slice(0, 80) : "",
    };
  });
  saveSetup(user.id, slug, candidates);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
