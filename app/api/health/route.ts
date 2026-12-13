import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  try {
    await connectDB();
    return NextResponse.json({ ok: true, data: { status: "healthy", db: "connected" } });
  } catch {
    return NextResponse.json({ ok: false, error: { code: "db_unavailable", message: "Database unavailable" } }, { status: 503 });
  }
}
