import { NextRequest, NextResponse } from "next/server";
import { createCase, listCases } from "@/lib/caseStore";

export const runtime = "nodejs";

/** List every saved case, newest first (summaries only). */
export async function GET() {
  const cases = await listCases();
  return NextResponse.json(
    cases.map((c) => ({
      caseNumber: c.caseNumber,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      status: c.status,
      insurer: c.insurer,
      amount: c.analysis?.amount || null,
      verdict: c.analysis?.verdict || null,
      claimRef: c.analysis?.claimRef || null,
      recovered: c.outcome?.recovered || null,
      turns: c.transcript.length,
    }))
  );
}

/** Open a new numbered case the moment a conversation starts. */
export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body?.analysis || !body?.letterText) {
    return NextResponse.json({ error: "missing-fields" }, { status: 400 });
  }
  const record = await createCase({
    insurer: body.insurer || body.analysis.insurer || "",
    language: body.language || "en",
    sampleId: body.sampleId || undefined,
    letterText: body.letterText,
    analysis: body.analysis,
    transcript: body.transcript || [],
    startedAt: body.startedAt,
  });
  return NextResponse.json({ caseNumber: record.caseNumber });
}
