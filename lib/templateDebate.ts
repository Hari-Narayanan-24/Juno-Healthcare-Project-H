import { AnalysisResult, DebateTurn, SessionOutcome } from "./types";

/**
 * When the user brings their OWN letter and no LLM key is configured,
 * we still hold a coherent debate: the coach's turns are built from
 * the analysis leverage points, and the rep follows the standard
 * escalation arc every insurer call follows (assert → check → concede
 * process). With keys set, /api/coach and /api/rep replace all this.
 */
export function buildTemplateDebate(a: AnalysisResult): DebateTurn[] {
  const strongest = a.leverage[0];
  const second = a.leverage[1];
  const third = a.leverage[2];

  const turns: DebateTurn[] = [
    {
      role: "coach",
      label: "Suggested opening",
      text: a.suggestedOpening,
      clause: strongest?.source,
    },
    {
      role: "you",
      text: `I'm calling about claim ${a.claimRef || "on my policy"}. Before anything else — ${strongest?.title.toLowerCase() || "I believe this denial is wrong"}. Can you tell me exactly what your decision was based on?`,
      duration: "0:14",
    },
    {
      role: "rep",
      text: `The claim was reviewed and declined — the reason on file is: ${a.denialReason} That's the assessment our team recorded.`,
      duration: "0:11",
    },
    {
      role: "coach",
      label: "That's an assertion, not evidence — press",
      text: second
        ? `Don't accept a restated conclusion. Put the second point to them: ${second.detail}`
        : `Ask them to produce the specific evidence and the exact clause wording they relied on.`,
      clause: second?.source,
    },
    {
      role: "you",
      text: second
        ? `${second.title}. ${second.quote ? `Your own document says: "${second.quote}". ` : ""}Please reopen the claim and review it against that.`
        : "Please state the exact clause wording and the evidence you relied on, and reopen the claim for review.",
      duration: "0:17",
    },
    {
      role: "rep",
      text: "I hear you. If there's supporting documentation on your side, I can log a formal reconsideration — though I should say re-reviews can take up to 20 working days.",
      duration: "0:12",
    },
    {
      role: "coach",
      label: "They've moved — now pin it down",
      text: third
        ? `Reconsideration is on the table. Anchor it: ask for a complaint reference number today, and put the backstop on record. ${third.detail}`
        : "Ask for a complaint reference number today and state you'll refer to the Financial Ombudsman Service if the final response is unfair.",
      clause: third?.source || "Financial Ombudsman Service",
    },
    {
      role: "you",
      text: "Please log the reconsideration now and give me the complaint reference before we finish. If the final response isn't fair, I'll refer this to the Financial Ombudsman Service — at no cost to me.",
      duration: "0:13",
    },
    {
      role: "rep",
      text: "That's noted and logged. Your reference is CR-" +
        String(Math.floor(1000 + Math.random() * 9000)) +
        "-X. I'm escalating to a senior assessor with your documents flagged for priority review within five working days. Written confirmation is on its way.",
      duration: "0:15",
    },
    {
      role: "coach",
      label: "Position secured",
      text: "Formal reconsideration, a senior assessor, a reference number and a five-day clock — with the Ombudsman held in reserve. That's a strong close. End the call politely and save the recording.",
    },
  ];
  return turns;
}

export function buildTemplateOutcome(a: AnalysisResult): SessionOutcome {
  return {
    status: "Claim reopened. Formal reconsideration logged",
    recovered: `${a.amount || "Full claim"} back in scope`,
    summary: `${a.insurer || "The insurer"} could not evidence the stated ground for declining ("${a.denialReason}") against the points raised. A formal reconsideration was logged with escalation to a senior assessor on a five working day clock, and the Financial Ombudsman route stays open.`,
    nextSteps: [
      "Email your supporting documents quoting the complaint reference from the call",
      "Diarise day 5. If no written outcome arrives, call again citing the priority commitment",
      "If the final response upholds the denial, refer to the Financial Ombudsman Service (free, within 6 months)",
    ],
    appealLetter: `Dear Customer Relations,

Re: ${a.claimRef ? `Claim ${a.claimRef}` : "My recent claim"}

I am writing to formalise the reconsideration agreed by telephone today.

My claim${a.amount ? ` (${a.amount})` : ""} was declined on the ground that: ${a.denialReason}

As raised on the call: ${a.leverage.map((l) => l.title).join("; ")}. Under ICOBS 8.1 a claim may not be unreasonably rejected, and I ask that the decision be reversed and the claim settled in full.

If I do not receive a fair final response within the committed timeframe, I will refer the matter to the Financial Ombudsman Service.

Yours faithfully`,
  };
}
