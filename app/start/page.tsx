"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { sampleCases } from "@/lib/samples";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "ml", label: "Malayalam" },
  { code: "hi", label: "Hindi" },
  { code: "es", label: "Spanish" },
  { code: "pl", label: "Polish" },
];

export default function StartPage() {
  const router = useRouter();
  const { session, update } = useSession();
  const [text, setText] = useState(session.letterText || "");
  const [insurer, setInsurer] = useState(session.insurer || "");
  const [language, setLanguage] = useState(session.language || "en");
  const [fileName, setFileName] = useState(session.fileName || "");
  const [sampleId, setSampleId] = useState(session.sampleId || "");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const readFile = async (f: File) => {
    setFileName(f.name);
    setSampleId("");
    if (f.type.startsWith("text/") || /\.(txt|md)$/i.test(f.name)) {
      setText(await f.text());
    } else if (!text) {
      setText(`[Attached document: ${f.name}]\n\nPaste the letter text here as well. The scanner reads the text directly.`);
    }
  };

  const loadAviva = () => {
    const s = sampleCases[0];
    setText(s.letterText);
    setInsurer("Aviva");
    setSampleId(s.id);
    setLanguage("ml");
    setFileName("");
  };

  const canScan = text.trim().length > 40;
  const policyId = insurer.toLowerCase().includes("aviva")
    ? "aviva"
    : insurer.toLowerCase().includes("bupa")
      ? "bupa"
      : null;

  const go = () => {
    update({
      letterText: text,
      insurer,
      language,
      fileName: fileName || undefined,
      sampleId: sampleId || undefined,
      analysis: undefined,
      transcript: [],
      outcome: undefined,
    });
    router.push("/scan");
  };

  return (
    <div className="container fade-in" style={{ padding: "60px 24px 90px" }}>
      <p className="eyebrow">Step one</p>
      <h1 style={{ fontSize: "clamp(28px,4vw,40px)", marginTop: 12 }}>
        Show us what they sent you.
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "60ch" }}>
        Paste the denial letter exactly as you received it. The more of the
        letter you include, the sharper the case we can build.
      </p>

      <div className="split" style={{ marginTop: 32 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <textarea
            className="letterbox"
            placeholder={`Dear Ms …,\n\nRE: Claim …\n\nWe have reviewed your claim and regret that we are unable to…`}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSampleId("");
            }}
          />
          <div
            className={`dropzone ${drag ? "drag" : ""}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f) readFile(f);
            }}
          >
            {fileName ? (
              <>📄 <strong>{fileName}</strong> attached. Drop another file to replace it.</>
            ) : (
              <>Drop the letter here, or tap to browse. PDF, photo or text file.</>
            )}
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.txt,.md,image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFile(f);
              }}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="field">
            <label>Who denied it?</label>
            <select className="select" value={insurer} onChange={(e) => setInsurer(e.target.value)}>
              <option value="">Select your insurer…</option>
              <option value="Aviva">Aviva</option>
              <option value="Bupa">Bupa</option>
            </select>
            <p style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.55, color: "var(--text-dim)" }}>
              We hold their real policy wording.{" "}
              {policyId ? (
                <Link href={`/policy/${policyId}`} style={{ cursor: "pointer", fontWeight: 700, color: "var(--amber)" }}>
                  Read it here →
                </Link>
              ) : (
                <span style={{ fontWeight: 700 }}>Read it here →</span>
              )}{" "}
              Every point we give you is checked against it.
            </p>
          </div>

          <div className="field">
            <label>The language you'll speak in the debate</label>
            <select className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          <Link href="/voices" className="voice-card" style={{ display: "block" }}>
            <p className="voice-title">Who speaks for you? →</p>
            <p className="voice-sub">
              A friendly voice is ready to say your lines. Or clone your own so
              the call happens in your voice.
            </p>
          </Link>

          <button className="btn btn-primary" disabled={!canScan} onClick={go}>
            Scan my letter →
          </button>

          <div style={{ borderTop: "1px dashed var(--paper-line)", paddingTop: 18 }}>
            <p style={{ fontSize: 13, fontWeight: 700, color: "var(--text-dim)", marginBottom: 12 }}>
              Want to see it working first?
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button className="sample-card" onClick={loadAviva}>
                <span className="sample-avatar">P</span>
                <span>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "var(--ink)" }}>
                    Aviva — pre-existing condition denial
                  </span>
                  <span style={{ fontSize: 12.5, color: "var(--text-dim)" }}>Priya · speaks Malayalam</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
