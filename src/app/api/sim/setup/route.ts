import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { getElectorateBySlug } from "@/lib/data-loader";
import { getSetup, saveSetup, type SetupCandidate, type WardPopularity } from "@/lib/sim-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

// A popularity percentage, or null if not a number.
function pct(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null;
}

// The candidate names and home tribal groups for one electorate.
export async function GET(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("electorate") ?? "";
  if (!getElectorateBySlug(slug)) return NextResponse.json({ error: "Unknown electorate" }, { status: 400 });
  const setup = getSetup(user.id, slug) ?? { candidates: [], wardPopularity: {} };
  return NextResponse.json(setup, { headers: NO_STORE });
}

export async function PUT(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  let body: { electorate?: unknown; candidates?: unknown; wardPopularity?: unknown };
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
      popularity: pct(o.popularity) ?? undefined,
    };
  });
  const wardPopularity: WardPopularity = {};
  const raw = (body.wardPopularity ?? {}) as Record<string, unknown>;
  for (const [wardId, arr] of Object.entries(raw).slice(0, 500)) {
    if (!/^[a-z0-9-]{1,120}$/.test(wardId) || !Array.isArray(arr)) continue;
    wardPopularity[wardId] = arr.slice(0, 50).map((v) => pct(v));
  }
  saveSetup(user.id, slug, { candidates, wardPopularity });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
