import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Guest access is closed; only authorised accounts can view the data.
export async function POST() {
  return NextResponse.json({ error: "Guest access is not available." }, { status: 403 });
}
