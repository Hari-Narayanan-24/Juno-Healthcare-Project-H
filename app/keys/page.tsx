"use client";

import { useEffect, useState } from "react";

const ENV_BLOCK = `OPENAI_API_KEY=paste_your_openai_key_here
ELEVENLABS_API_KEY=paste_your_elevenlabs_key_here
NEXT_PUBLIC_FORCE_DEMO=false`;

export default function KeysPage() {
  const [status, setStatus] = useState<{ openai: boolean; elevenlabs: boolean; demoForced: boolean } | null>(null);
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

  const Row = ({ ok, name, does }: { ok?: boolean; name: string; does: string }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 0", borderBottom: "1.5px dashed var(--paper-line)" }}>
      <span className={`chip ${ok ? "chip-clause" : "chip-denied"}`}>{ok ? "✓ found" : "not yet"}</span>
      <div>
        <p style={{ fontWeight: 700, color: "var(--ink)", fontSize: 14.5 }}>{name}</p>
        <p style={{ fontSize: 13, color: "var(--text-dim)", marginTop: 2, lineHeight: 1.6 }}>{does}</p>
      </div>
    </div>
  );

  return (
    <div className="container" style={{ padding: "44px 20px 90px", maxWidth: 720 }}>
      <p className="eyebrow">Your keys</p>
      <h1 style={{ fontSize: "clamp(26px,4vw,36px)", marginTop: 12 }}>
        Two keys switch everything on
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "58ch" }}>
        The whole app runs right now on the built-in demo. Add these two keys
        and the scanner, the live rep, the coach and the voices all go live.
        Keys stay on your machine. They never touch the browser.
      </p>

      <div className="card" style={{ marginTop: 26 }}>
        <Row
          ok={status?.openai}
          name="OpenAI key"
          does="Reads your letter, judges whether the claim is winnable, writes every line on the call, and powers the meaning-based policy matching."
        />
        <Row
          ok={status?.elevenlabs}
          name="ElevenLabs key"
          does="Turns your push-to-talk speech into text, clones your voice, and speaks the call out loud in any language."
        />
        <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 0 2px" }}>
          <span className={`chip ${status?.demoForced ? "chip-amber" : "chip-clause"}`}>
            {status?.demoForced ? "demo mode on" : "live when keys exist"}
          </span>
          <p style={{ fontSize: 13, color: "var(--text-dim)", lineHeight: 1.6 }}>
            Demo mode is controlled by NEXT_PUBLIC_FORCE_DEMO in the same file.
          </p>
        </div>
      </div>

      <div style={{ marginTop: 28 }}>
        <p className="eyebrow">How to add them</p>
        <ol style={{ margin: "14px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 }}>
          <li style={{ display: "flex", gap: 12, fontSize: 14.5, lineHeight: 1.7 }}>
            <span className="how-card n" style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--amber-soft)", color: "var(--amber-deep)", display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>1</span>
            <span>In the project folder, make a file called <strong style={{ color: "var(--ink)" }}>.env.local</strong> (next to package.json).</span>
          </li>
          <li style={{ display: "flex", gap: 12, fontSize: 14.5, lineHeight: 1.7 }}>
            <span style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--amber-soft)", color: "var(--amber-deep)", display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>2</span>
            <span>Paste this in and swap in your real keys:</span>
          </li>
        </ol>
        <div className="letter-paper" style={{ marginTop: 12 }}>{ENV_BLOCK}</div>
        <div style={{ display: "flex", gap: 10, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn btn-primary btn-sm" onClick={copy}>
            {copied ? "✓ Copied" : "Copy the block"}
          </button>
          <p style={{ fontSize: 13.5, color: "var(--text-dim)" }}>
            3. Restart the app (<span style={{ fontFamily: "var(--font-mono)" }}>npm run dev</span>) and this page will show two green ticks.
          </p>
        </div>
      </div>
    </div>
  );
}
