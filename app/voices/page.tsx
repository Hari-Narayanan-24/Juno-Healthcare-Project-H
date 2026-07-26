"use client";

import { useEffect, useRef, useState } from "react";
import {
  SavedVoice,
  listVoices,
  saveVoice,
  removeVoice,
  getActiveVoiceId,
  setActiveVoice,
} from "@/lib/voices";

const PREVIEW_LINE =
  "Hello, I'm calling about my claim. I'd like the decision looked at again, please.";

export default function VoicesPage() {
  const [voices, setVoices] = useState<SavedVoice[]>([]);
  const [activeId, setActiveId] = useState("default");
  const [label, setLabel] = useState("");
  const [state, setState] = useState<"idle" | "recording" | "saving">("idle");
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState("");
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const refresh = () => {
    setVoices(listVoices());
    setActiveId(getActiveVoiceId());
  };
  useEffect(refresh, []);

  const playPreviewAudio = (src: string) => {
    try {
      previewAudioRef.current?.pause();
      const el = new Audio(src);
      previewAudioRef.current = el;
      el.play();
    } catch {}
  };

  // Leaving this page stops the mic, the timer and any playback dead.
  useEffect(() => {
    return () => {
      try {
        if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      } catch {}
      try {
        recRef.current?.stream.getTracks().forEach((t) => t.stop());
      } catch {}
      recRef.current = null;
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        previewAudioRef.current?.pause();
        previewAudioRef.current = null;
      } catch {}
      try {
        window.speechSynthesis.cancel();
      } catch {}
    };
  }, []);

  const preview = async (v: SavedVoice) => {
    if (v.source === "cloned" && v.voiceId) {
      try {
        const r = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: PREVIEW_LINE, voiceId: v.voiceId }),
        });
        if (r.ok) {
          playPreviewAudio(URL.createObjectURL(await r.blob()));
          return;
        }
      } catch {}
    }
    if (v.sampleB64) {
      playPreviewAudio(`data:${v.sampleMime || "audio/webm"};base64,${v.sampleB64}`);
      return;
    }
    if (v.source === "default") {
      try {
        const r = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: PREVIEW_LINE, role: "user" }),
        });
        if (r.ok) {
          playPreviewAudio(URL.createObjectURL(await r.blob()));
          return;
        }
      } catch {}
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(PREVIEW_LINE));
      } catch {}
    }
  };

  const startRecording = async () => {
    if (!label.trim()) {
      setNote("Give your voice a name first, like My voice or Mum's voice.");
      return;
    }
    setNote("");
    try {
      previewAudioRef.current?.pause();
      window.speechSynthesis?.cancel();
    } catch {}
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setState("saving");
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        const b64 = await new Promise<string>((res) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result).split(",")[1] || "");
          fr.readAsDataURL(blob);
        });

        let voiceId: string | undefined;
        try {
          const form = new FormData();
          form.append("audio", blob, "sample.webm");
          form.append("name", label.trim());
          const r = await fetch("/api/voice-clone", { method: "POST", body: form });
          if (r.ok) {
            voiceId = (await r.json()).voiceId;
            setNote(`${label.trim()} is cloned and ready to speak.`);
          } else {
            setNote(
              `${label.trim()} is saved. It becomes a real cloned voice the moment your ElevenLabs key is in place.`
            );
          }
        } catch {
          setNote(`${label.trim()} is saved and will clone once your ElevenLabs key is in place.`);
        }

        const v: SavedVoice = {
          id: `v-${Date.now()}`,
          label: label.trim(),
          source: "cloned",
          voiceId,
          sampleB64: b64,
          sampleMime: blob.type,
          createdAt: Date.now(),
        };
        saveVoice(v);
        setActiveVoice(v.id);
        setLabel("");
        setState("idle");
        refresh();
      };
      mr.start();
      recRef.current = mr;
      setState("recording");
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s >= 19 && recRef.current?.state === "recording") recRef.current.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setNote("Your microphone is blocked. Allow mic access in the browser and try again.");
    }
  };

  const stopRecording = () => {
    if (recRef.current?.state === "recording") recRef.current.stop();
  };

  return (
    <div className="container" style={{ padding: "44px 20px 90px", maxWidth: 760 }}>
      <p className="eyebrow">Voices</p>
      <h1 style={{ fontSize: "clamp(26px,4vw,36px)", marginTop: 12 }}>
        Who speaks for you on the call
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "58ch" }}>
        Pick the voice that says your lines out loud. Use the built-in one, or
        record twenty seconds of yourself and the call happens in your own voice,
        in whichever language you choose.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 28 }}>
        {voices.map((v) => (
          <div
            key={v.id}
            className="card"
            style={{
              display: "flex", alignItems: "center", gap: 14, padding: "18px 20px",
              borderColor: activeId === v.id ? "var(--amber)" : undefined,
            }}
          >
            <div className="sample-avatar" style={{ background: v.source === "default" ? "var(--ink)" : "var(--amber)" }}>
              {v.label[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontWeight: 700, color: "var(--ink)", fontSize: 15 }}>
                {v.label}
                {activeId === v.id && <span className="chip chip-amber" style={{ marginLeft: 10 }}>speaking for you</span>}
              </p>
              <p style={{ fontSize: 12.5, color: "var(--text-dim)", marginTop: 3 }}>
                {v.source === "default"
                  ? "Built in. Always available."
                  : v.voiceId
                    ? "Cloned with ElevenLabs. Ready in every language."
                    : "Recorded and saved. Clones itself once your ElevenLabs key is added."}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => preview(v)}>▶ Hear it</button>
              {activeId !== v.id && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setActiveVoice(v.id);
                    refresh();
                  }}
                >
                  Use this voice
                </button>
              )}
              {v.source === "cloned" && (
                <button
                  className="btn btn-ghost btn-sm"
                  aria-label={`Remove ${v.label}`}
                  onClick={() => {
                    removeVoice(v.id);
                    refresh();
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="voice-card" style={{ marginTop: 24 }}>
        <p className="voice-title">Add your own voice</p>
        <p className="voice-sub">
          Name it, then read a couple of sentences aloud. Twenty seconds is plenty.
        </p>
        <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ maxWidth: 220 }}
            placeholder="Name this voice"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            disabled={state !== "idle"}
          />
          {state === "recording" ? (
            <>
              <button className="btn btn-amber btn-sm" onClick={stopRecording}>
                ■ Stop ({20 - seconds}s left)
              </button>
              <span className="live-wave">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <i key={i} style={{ animationDelay: `${i * 0.1}s` }} />
                ))}
              </span>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={startRecording} disabled={state === "saving"}>
              {state === "saving" ? "Saving…" : "🎙 Record"}
            </button>
          )}
        </div>
        {note && <p className="voice-note">{note}</p>}
        {state === "idle" && !note && (
          <p className="voice-script">
            Try reading: “{PREVIEW_LINE}”
          </p>
        )}
      </div>
    </div>
  );
}
