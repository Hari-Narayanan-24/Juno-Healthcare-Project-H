import { appConfig } from "@/config/app.config";

const BASE = "https://api.elevenlabs.io/v1";

/** Speech-to-text via ElevenLabs Scribe. Returns the raw transcript. */
export async function transcribe(audio: Blob, languageCode?: string): Promise<string> {
  const { apiKey, sttModel } = appConfig.elevenlabs;
  if (!apiKey) throw new Error("no-elevenlabs-key");
  const form = new FormData();
  form.append("file", audio, "note.webm");
  form.append("model_id", sttModel);
  if (languageCode && languageCode !== "auto") form.append("language_code", languageCode);
  const r = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: form,
  });
  if (!r.ok) throw new Error(`elevenlabs stt ${r.status}: ${await r.text()}`);
  const d = await r.json();
  return d.text ?? "";
}

/** Text-to-speech. Returns MP3 bytes. */
export async function speak(text: string, voiceId: string): Promise<ArrayBuffer> {
  const { apiKey, ttsModel } = appConfig.elevenlabs;
  if (!apiKey) throw new Error("no-elevenlabs-key");
  const r = await fetch(`${BASE}/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: ttsModel,
      voice_settings: { stability: 0.45, similarity_boost: 0.7 },
    }),
  });
  if (!r.ok) throw new Error(`elevenlabs tts ${r.status}: ${await r.text()}`);
  return r.arrayBuffer();
}
