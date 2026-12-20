import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth";
import { deleteRun, getRun } from "@/lib/sim-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

async function parseId(params: Promise<{ id: string }>): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const id = await parseId(params);
  const run = id ? getRun(user.id, id) : null;
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ run }, { headers: NO_STORE });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { tier, user } = await getAccess();
  if (tier !== "full" || !user) return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  const id = await parseId(params);
  if (!id || !deleteRun(user.id, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
