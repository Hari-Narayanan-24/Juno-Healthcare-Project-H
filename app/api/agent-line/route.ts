import { NextRequest, NextResponse } from "next/server";
import { chatLLM } from "@/lib/llm";
import { AnalysisResult, DebateTurn } from "@/lib/types";

export const runtime = "nodejs";

/**
 * Autopilot's writer. GPT turns the coach's tactical point into the
 * exact sentence the user's agent says next, first person, in the
 * user's chosen language. ElevenLabs then voices it as the user.
 */
export async function POST(req: NextRequest) {
  const { analysis, transcript, language } = (await req.json()) as {
    analysis: AnalysisResult;
    transcript: DebateTurn[];
    language?: string;
  };

  const lastCoach = [...transcript].reverse().find((t) => t.role === "coach");
  const convo = transcript
    .filter((t) => t.role !== "coach")
    .slice(-6)
    .map((t) => `${t.role === "you" ? "ME" : "REP"}: ${t.text}`)
    .join("\n");

  try {
    const line = await chatLLM(
      `You speak AS the policyholder on a call with ${analysis.insurer} about a denied claim (${analysis.denialReason}). Turn the coach's tactical point into what you say next: first person, firm but polite, natural spoken style, maximum 45 words, no quotes or stage directions.${language && language !== "en" ? ` Reply in language code "${language}" followed on a new line by "EN: " and the English version.` : ""}`,
      [
        {
          role: "user",
          content: `Conversation so far:\n${convo || "(call just started)"}\n\nCoach's point to deliver now: ${lastCoach?.text || analysis.suggestedOpening}`,
        },
      ],
      { maxTokens: 160 }
    );

    if (language && language !== "en" && line.includes("EN:")) {
      const [original, en] = line.split(/\nEN:\s*/);
      return NextResponse.json({ text: en.trim(), original: original.trim(), lang: language });
    }
    return NextResponse.json({ text: line.trim(), lang: "en" });
  } catch {
    return NextResponse.json(
      { error: "no-llm-key", hint: "Add your OpenAI key to enable the live autopilot writer." },
      { status: 503 }
    );
  }
}
