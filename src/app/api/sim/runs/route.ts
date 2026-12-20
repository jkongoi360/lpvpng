import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { getElectorateBySlug } from "@/lib/data-loader";
import { listRuns, saveRun } from "@/lib/sim-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const MAX_BYTES = 5 * 1024 * 1024;

// Completed ward-by-ward counts for one electorate, newest first.
export async function GET(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const slug = new URL(req.url).searchParams.get("electorate") ?? "";
  if (!getElectorateBySlug(slug)) return NextResponse.json({ error: "Unknown electorate" }, { status: 400 });
  return NextResponse.json({ runs: listRuns(user.id, slug) }, { headers: NO_STORE });
}

// Save a completed count: candidates, ward votes and the full result.
export async function POST(req: Request) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const text = await req.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const slug = typeof body.electorate === "string" ? body.electorate : "";
  if (!getElectorateBySlug(slug)) return NextResponse.json({ error: "Unknown electorate" }, { status: 400 });

  const candidates = body.candidates as { id: number; name: string }[] | undefined;
  const result = body.result as
    | { winnerId?: number; winnerVotes?: number; winnerPercentage?: number; rounds?: unknown[] }
    | undefined;
  if (
    !Array.isArray(candidates) ||
    candidates.length < 2 ||
    candidates.length > 50 ||
    !Array.isArray(body.wardVotes) ||
    !result ||
    !Array.isArray(result.rounds) ||
    typeof result.winnerVotes !== "number" ||
    typeof result.winnerPercentage !== "number"
  ) {
    return NextResponse.json({ error: "Incomplete session" }, { status: 400 });
  }
  const winner = candidates.find((c) => c.id === result.winnerId);
  const id = saveRun(
    user.id,
    slug,
    {
      candidateCount: candidates.length,
      winnerName: String(winner?.name ?? "Unknown").slice(0, 120),
      winnerVotes: Math.round(result.winnerVotes),
      winnerPct: result.winnerPercentage,
      rounds: result.rounds.length,
    },
    JSON.stringify({
      candidates: body.candidates,
      wardVotes: body.wardVotes,
      result: body.result,
    })
  );
  return NextResponse.json({ id }, { status: 201, headers: NO_STORE });
}
