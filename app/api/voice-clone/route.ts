import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/config/app.config";

export const runtime = "nodejs";

/**
 * Instant Voice Clone via the ElevenLabs API (POST /v1/voices/add).
 * Takes the user's recorded sample and returns a voice_id the agent
 * then speaks with, in any supported language, using the
 * multilingual TTS model. Dry run: without a key this returns 503
 * and the app keeps the sample stored, ready to clone the moment
 * the key lands in .env.local.
 */
export async function POST(req: NextRequest) {
  if (!appConfig.elevenlabs.apiKey) {
    return NextResponse.json(
      {
        error: "no-elevenlabs-key",
        hint: "Sample saved. Add ELEVENLABS_API_KEY and record again (or press Clone) to create your voice.",
      },
      { status: 503 }
    );
  }

  const form = await req.formData();
  const file = form.get("audio") as File | null;
  const name = String(form.get("name") || "Recourse user voice");
  if (!file) return NextResponse.json({ error: "no-audio" }, { status: 400 });

  const upstream = new FormData();
  upstream.append("name", name);
  upstream.append("files", file, "sample.webm");
  upstream.append(
    "description",
    "Recourse: user voice for speaking their own insurance appeal"
  );

  const r = await fetch("https://api.elevenlabs.io/v1/voices/add", {
    method: "POST",
    headers: { "xi-api-key": appConfig.elevenlabs.apiKey },
    body: upstream,
  });
  if (!r.ok) {
    return NextResponse.json(
      { error: "clone-failed", detail: await r.text() },
      { status: 502 }
    );
  }
  const d = await r.json();
  return NextResponse.json({ voiceId: d.voice_id });
}
