import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/config/app.config";
import { chatLLM } from "@/lib/llm";
import { speak } from "@/lib/elevenlabs";
import { DebateTurn } from "@/lib/types";

export const runtime = "nodejs";

/**
 * The insurer-side voice in the debate. Gets the WHOLE conversation
 * as context every turn. Speaks like a real claims-line rep: defensive
 * at first, concedes process only when confronted with specifics.
 * With an ElevenLabs key, the reply also comes back as spoken audio.
 */
export async function POST(req: NextRequest) {
  const { analysis, transcript } = await req.json();

  const history = (transcript as DebateTurn[])
    .filter((t) => t.role !== "coach")
    .map((t) => ({
      role: (t.role === "you" ? "user" : "assistant") as "user" | "assistant",
      content: t.text,
    }));

  let text: string;
  try {
    text = await chatLLM(
      `You are a claims-line representative at ${analysis?.insurer || "a UK health insurer"}.
Context: the customer disputes this denial — ${analysis?.denialReason || "a declined claim"}${analysis?.claimRef ? ` (claim ${analysis.claimRef})` : ""}.
Behave like a real rep: professional, initially defensive, citing "our records" and "the assessment on file". When the customer cites specific evidence, policy wording, ICOBS 8.1 or the Financial Ombudsman, concede realistic process steps (re-review, reference numbers, escalation to a senior assessor, working-day timelines). Never invent facts in the insurer's favour. SPOKEN style, maximum 55 words, no stage directions.`,
      history.length ? history : [{ role: "user", content: "Hello, I'm calling about my declined claim." }],
      { maxTokens: 160 }
    );
  } catch {
    return NextResponse.json(
      { error: "no-llm-key", hint: "Add LLM_API_KEY to .env.local to enable the live rep." },
      { status: 503 }
    );
  }

  let audio: string | null = null;
  if (appConfig.elevenlabs.apiKey) {
    try {
      const buf = await speak(text, appConfig.elevenlabs.repVoiceId);
      audio = Buffer.from(buf).toString("base64");
    } catch (e) {
      console.error("rep tts failed", e);
    }
  }

  return NextResponse.json({ text, audio, duration: `0:${String(Math.min(59, Math.max(6, Math.round(text.split(" ").length / 2.6)))).padStart(2, "0")}` });
}
