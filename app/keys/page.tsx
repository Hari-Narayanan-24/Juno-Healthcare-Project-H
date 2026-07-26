"use client";

import { useEffect, useState } from "react";

const ENV_BLOCK = `LLM_API_KEY=paste_your_key_here
ELEVENLABS_API_KEY=paste_your_elevenlabs_key_here
NEXT_PUBLIC_FORCE_DEMO=false`;

export default function KeysPage() {
  const [status, setStatus] = useState<{ openai: boolean; elevenlabs: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then(setStatus).catch(() => {});
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ENV_BLOCK);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const chip = (ok?: boolean) => (
    <span className={`chip ${ok ? "chip-clause" : "chip-denied"}`}>{ok ? "✓ found" : "not yet"}</span>
  );

  return (
    <div className="container fade-in" style={{ padding: "60px 24px 90px", maxWidth: 720 }}>
      <p className="eyebrow">Your keys</p>
      <h1 style={{ fontSize: "clamp(26px,4vw,36px)", marginTop: 12 }}>
        Two keys switch everything on
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "58ch" }}>
        The whole app runs right now on the built-in demo. Add these two keys
        and the scanner, the live rep, the coach and the voices all go live.
        Keys stay on your machine.
      </p>

      <div className="card" style={{ padding: "6px 22px", marginTop: 26 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 0", borderBottom: "1.5px dashed var(--paper-line)" }}>
          {chip(status?.openai)}
          <div>
            <p style={{ fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>LLM key</p>
            <p style={{ fontSize: 13, color: "var(--text-dim)", marginTop: 2, lineHeight: 1.6 }}>
              Reads your letter, judges the claim, writes every line on the call.
            </p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 0" }}>
          {chip(status?.elevenlabs)}
          <div>
            <p style={{ fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>ElevenLabs key</p>
            <p style={{ fontSize: 13, color: "var(--text-dim)", marginTop: 2, lineHeight: 1.6 }}>
              Push-to-talk transcription, voice cloning, spoken replies.
            </p>
          </div>
        </div>
      </div>

      <p className="section-label" style={{ color: "var(--text-dim)", marginTop: 28 }}>How to add them</p>
      <div
        style={{
          background: "var(--paper-deep)", border: "1.5px solid var(--paper-line)", borderRadius: 16,
          padding: 20, marginTop: 12, fontFamily: "var(--font-mono)", fontSize: 12,
          lineHeight: 1.85, whiteSpace: "pre-wrap", color: "var(--text)",
        }}
      >
        {ENV_BLOCK}
      </div>
      <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={copy}>
        {copied ? "✓ Copied" : "Copy the block"}
      </button>
      <p style={{ fontSize: 13, color: "var(--text-faint)", marginTop: 12, lineHeight: 1.6 }}>
        Save it as .env.local next to package.json, then restart the app.
      </p>
    </div>
  );
}
