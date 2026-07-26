import { NextRequest, NextResponse } from "next/server";
import { chatLLM, extractJson } from "@/lib/llm";
import { DebateTurn, AnalysisResult } from "@/lib/types";
import { policyIdFor, retrieveClauses } from "@/lib/rag";

export const runtime = "nodejs";

/**
 * The coach in your corner. Reads the whole exchange after every rep
 * reply and hands you the next talking point, grounded ONLY in the
 * analysed leverage — it never drifts off-policy.
 */
export async function POST(req: NextRequest) {
  const { analysis, transcript } = (await req.json()) as {
    analysis: AnalysisResult;
    transcript: DebateTurn[];
  };

  const convo = transcript
    .filter((t) => t.role !== "coach")
    .map((t) => `${t.role === "you" ? "CUSTOMER" : "REP"}: ${t.text}`)
    .join("\n");

  const leverage = analysis.leverage
    .map((l, i) => `${i + 1}. [${l.source}] ${l.title} — ${l.detail}`)
    .join("\n");

  // RAG: pull the handbook clauses most relevant to the rep's last line,
  // so every coaching point is validated against the actual policy text
  let clauseBlock = "";
  const pid = policyIdFor(analysis.insurer);
  if (pid) {
    const lastRep = [...transcript].reverse().find((t) => t.role === "rep")?.text || analysis.denialReason;
    const clauses = await retrieveClauses(pid, lastRep, 2);
    if (clauses.length) {
      clauseBlock = `\nVERBATIM POLICY CLAUSES you may quote (cite the § number):\n${clauses.map((c) => `[${c.section}] ${c.text}`).join("\n---\n")}`;
    }
  }

  try {
    const raw = await chatLLM(
      `You are a consumer-rights debate coach on a live call with ${analysis.insurer}. The customer's case:
Denial: ${analysis.denialReason}
Leverage points (use ONLY these, strongest first):
${leverage}
${clauseBlock}

Return STRICT JSON: {"label":string (short headline like "They dodged the clause — press again"),"text":string (the next point the customer should make, direct second person, max 55 words),"clause":string (the source being cited)}.
Escalate logically: evidence → regulation → reference number + Financial Ombudsman. If the rep has conceded a re-review or escalation, tell the customer to lock in a reference number and end the call. No prose outside JSON.`,
      [{ role: "user", content: convo || "The call is starting. Give the opening point." }],
      { maxTokens: 200, json: true }
    );
    const parsed = extractJson<{ label: string; text: string; clause: string }>(raw);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json(
      { error: "no-llm-key", hint: "Add LLM_API_KEY to .env.local to enable live coaching." },
      { status: 503 }
    );
  }
}
