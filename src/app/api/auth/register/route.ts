import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Registration is closed. Accounts are added by the administrator only.
export async function POST() {
  return NextResponse.json({ error: "Registration is closed." }, { status: 403 });
}
