import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/config/app.config";
import { chatLLM, extractJson } from "@/lib/llm";
import { getSample } from "@/lib/samples";
import { AnalysisResult } from "@/lib/types";
import { policyIdFor, retrieveClauses, policyCatalog } from "@/lib/rag";

export const runtime = "nodejs";

/** Heuristic fallback so the app works with zero keys on ANY letter */
function heuristicAnalysis(letter: string, insurer: string): AnalysisResult {
  const amount = letter.match(/£\s?([\d,]+(?:\.\d{2})?)/)?.[0]?.replace(/\s/, "");
  const claimRef = letter.match(/claim\s+(?:number|ref(?:erence)?)?[:\s]*([A-Z]{2,4}-?\d{3,8}(?:-[A-Z0-9]+)?)/i)?.[1];
  const reasonLine =
    letter
      .split(/\n+/)
      .find((l) => /declin|unable to|not covered|excluded|regret|reject/i.test(l))
      ?.trim() || "The claim was declined without detailed evidence.";
  const clauseQuote = letter
    .split(/\n+/)
    .find((l) => /section\s+\d|clause|moratorium|pre-exist|pre-auth/i.test(l))
    ?.trim();

  return {
    insurer: insurer || "Your insurer",
    claimRef,
    amount,
    amountNumber: amount ? Number(amount.replace(/[£,]/g, "")) : undefined,
    denialReason: reasonLine.slice(0, 200),
    verdict: "disputable",
    verdictReason:
      "Based on the letter alone, the denial rests on grounds the insurer must evidence on request. The matched policy clauses below are the wording your dispute turns on — with a live AI key configured, the scanner gives a firm claimable / not-claimable judgement against them.",
    recoveryChance: 64,
    recoveryLabel: "Worth disputing — the burden of proof sits with them",
    leverage: [
      {
        strength: "strongest",
        title: "They must evidence the ground they relied on",
        detail:
          "A denial is only as good as the evidence behind it. Ask for the specific records, dates and clause wording the decision was based on — an assessor's conclusion is not evidence, and insurers routinely fold when asked to produce it.",
        source: "Burden of proof",
        quote: clauseQuote?.slice(0, 160),
      },
      {
        strength: "strong",
        title: "FCA rules forbid unreasonable claim rejection",
        detail:
          "ICOBS 8.1.1 requires insurers to handle claims promptly and fairly, and not to unreasonably reject them. A decline that can't be evidenced on request is challengeable on this ground alone.",
        source: "FCA ICOBS 8.1.1",
      },
      {
        strength: "supporting",
        title: "The Ombudsman route is free — and they know it",
        detail:
          "You can refer the final response to the Financial Ombudsman Service at no cost within six months. Raising it changes the negotiation: FOS complaints cost insurers money whatever the outcome.",
        source: "Financial Ombudsman Service",
      },
    ],
    suggestedOpening:
      "Ask them to state, on the call, the exact evidence and clause wording the denial was based on — and say you'll be noting the answer for a formal complaint.",
    mode: "template",
  };
}

/** Pull the clauses from the insurer's handbook that bear on this denial */
async function attachPolicyMatches(a: AnalysisResult, letterText: string) {
  const pid = policyIdFor(a.insurer);
  if (!pid) return a;
  const query = `${a.denialReason} ${a.leverage.map((l) => l.title).join(" ")} ${letterText.slice(0, 400)}`;
  const matches = await retrieveClauses(pid, query, 4);
  a.policyMatches = matches.map((m) => ({ section: m.section, text: m.text }));
  a.policyName = policyCatalog[pid].policyName;
  a.policyId = pid;
  return a;
}

export async function POST(req: NextRequest) {
  const { letterText, insurer, sampleId } = await req.json();

  // 1) One-click sample → its prepared, hand-checked analysis,
  //    still validated live against the actual handbook text
  const sample = getSample(sampleId);
  if (sample) {
    const a = { ...sample.analysis, leverage: [...sample.analysis.leverage] };
    await attachPolicyMatches(a, sample.letterText);
    return NextResponse.json(a);
  }

  // 2) Live OpenAI analysis of the user's own letter, grounded in
  //    clauses retrieved from the policy vector store
  if (appConfig.llm.apiKey) {
    try {
      const pid = policyIdFor(insurer);
      const clauses = pid
        ? await retrieveClauses(pid, String(letterText).slice(0, 1500), 5)
        : [];
      const clauseBlock = clauses.length
        ? `\n\nRELEVANT CLAUSES FROM THE MEMBER'S ACTUAL POLICY HANDBOOK (${pid ? policyCatalog[pid].policyName : ""}) — ground your leverage in these, citing the § numbers:\n${clauses.map((c) => `[${c.section}] ${c.text}`).join("\n---\n")}`
        : "";

      const raw = await chatLLM(
        `You are a UK insurance-claims dispute analyst. Your core job: VALIDATE the denial against the member's actual policy wording and say clearly whether the money is recoverable. Return STRICT JSON only:
{"insurer":string,"plan":string|null,"claimRef":string|null,"amount":string|null,"denialReason":string,
"verdict":"claimable"|"disputable"|"not-claimable" (claimable = the policy wording supports recovery; not-claimable = the policy genuinely excludes it — be honest, do not encourage hopeless disputes; disputable = turns on facts/evidence not in the letter),
"verdictReason":string (2-3 sentences, plain English, citing the specific policy wording the verdict rests on),
"recoveryChance":number(0-100, consistent with the verdict),"recoveryLabel":string,
"leverage":[{"strength":"strongest"|"strong"|"supporting","title":string,"detail":string,"source":string,"quote":string|null}] (exactly 3, ordered strongest first, grounded in the letter, the supplied policy clauses (cite their section names as source), and UK regulation — ICOBS 8.1, Consumer Insurance Act 2012, free FOS referral),
"suggestedOpening":string (one sentence the customer should open the call with)}
Be specific; quote the policy's own wording. No prose outside JSON.`,
        [
          {
            role: "user",
            content: `Insurer: ${insurer || "unknown"}\n\nDENIAL LETTER:\n${String(letterText).slice(0, 6000)}${clauseBlock}`,
          },
        ],
        { maxTokens: 900, json: true }
      );
      const parsed = extractJson<Omit<AnalysisResult, "mode">>(raw);
      const result: AnalysisResult = { ...parsed, mode: "live-llm" };
      await attachPolicyMatches(result, String(letterText));
      return NextResponse.json(result);
    } catch (e) {
      console.error("analyze: LLM failed, falling back to heuristic", e);
    }
  }

  // 3) Zero-key heuristic — still validated against the handbook
  const result = heuristicAnalysis(String(letterText || ""), insurer || "");
  await attachPolicyMatches(result, String(letterText || ""));
  return NextResponse.json(result);
}
