import { NextRequest, NextResponse } from "next/server";
import { getCase, updateCase } from "@/lib/caseStore";

export const runtime = "nodejs";

/** Retrieve one full case record by its case number. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ num: string }> }
) {
  const { num } = await params;
  const record = await getCase(num);
  if (!record) return NextResponse.json({ error: "not-found" }, { status: 404 });
  return NextResponse.json(record);
}

/** Save progress into the case: transcript, outcome, timings, status. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ num: string }> }
) {
  const { num } = await params;
  const body = await req.json();
  const allowed: Record<string, unknown> = {};
  for (const k of ["transcript", "outcome", "startedAt", "endedAt", "status", "analysis"]) {
    if (body[k] !== undefined) allowed[k] = body[k];
  }
  const record = await updateCase(num, allowed);
  if (!record) return NextResponse.json({ error: "not-found" }, { status: 404 });
  return NextResponse.json({ ok: true, caseNumber: record.caseNumber });
}
