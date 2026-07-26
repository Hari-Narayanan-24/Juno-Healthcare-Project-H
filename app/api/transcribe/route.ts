import { NextRequest, NextResponse } from "next/server";
import { transcribe } from "@/lib/elevenlabs";
import { chatLLM } from "@/lib/llm";
import { appConfig } from "@/config/app.config";

export const runtime = "nodejs";

/**
 * Push-to-talk lands here: audio in → transcript out.
 * If the speaker used another language, the LLM translates and the
 * response carries BOTH — the original for the user's own bubble,
 * the English line that actually gets sent to the rep.
 */
export async function POST(req: NextRequest) {
  if (!appConfig.elevenlabs.apiKey) {
    return NextResponse.json(
      { error: "no-elevenlabs-key", hint: "Add ELEVENLABS_API_KEY to .env.local for voice input — chat mode works meanwhile." },
      { status: 503 }
    );
  }

  const form = await req.formData();
  const file = form.get("audio") as File | null;
  const language = String(form.get("language") || "en");
  if (!file) return NextResponse.json({ error: "no-audio" }, { status: 400 });

  const original = await transcribe(file, language);

  if (language === "en" || !original.trim()) {
    return NextResponse.json({ text: original, original: null, lang: "en" });
  }

  let english = original;
  try {
    english = await chatLLM(
      "Translate the customer's spoken sentence into natural, firm English suitable for an insurance-claims phone call. Return ONLY the translation.",
      [{ role: "user", content: original }],
      { maxTokens: 120 }
    );
  } catch {
    // no LLM key: send the original through untranslated
  }

  return NextResponse.json({ text: english.trim(), original, lang: language });
}
