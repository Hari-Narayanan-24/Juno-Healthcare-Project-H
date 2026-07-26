import { NextRequest, NextResponse } from "next/server";
import { speak } from "@/lib/elevenlabs";
import { appConfig } from "@/config/app.config";

export const runtime = "nodejs";

/**
 * Text to ElevenLabs voice. `role` picks a stock voice ("rep" or
 * "coach"); `voiceId` overrides it, which is how the user's own
 * cloned voice speaks their lines. GPT writes the words, ElevenLabs
 * says them, in the user's language, in the user's voice.
 */
export async function POST(req: NextRequest) {
  const { text, role, voiceId } = await req.json();
  if (!appConfig.elevenlabs.apiKey) {
    return NextResponse.json({ error: "no-elevenlabs-key" }, { status: 503 });
  }
  const voice =
    voiceId ||
    (role === "coach"
      ? appConfig.elevenlabs.coachVoiceId
      : role === "user"
        ? appConfig.elevenlabs.userDefaultVoiceId
        : appConfig.elevenlabs.repVoiceId);
  const buf = await speak(String(text).slice(0, 600), voice);
  return new NextResponse(buf, { headers: { "content-type": "audio/mpeg" } });
}
