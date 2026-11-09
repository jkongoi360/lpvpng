import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Online payment is closed. Access is granted by the administrator only.
export async function POST() {
  return NextResponse.json({ error: "Online payment is not available." }, { status: 403 });
}
