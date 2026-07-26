"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { sampleCases, ukInsurers, insurerPolicies } from "@/lib/samples";
import { appConfig } from "@/config/app.config";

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
    } else {
      // PDF / image: kept as the attached document; in live mode the
      // API extracts it — for now ask for the text alongside.
      if (!text) {
        setText(
          `[Attached document: ${f.name}]\n\nPaste the letter text here as well. The scanner reads the text directly.`
        );
      }
    }
  };

  const loadSample = (id: string) => {
    const s = sampleCases.find((x) => x.id === id)!;
    setText(s.letterText);
    setInsurer(s.insurer);
    setSampleId(id);
    setFileName("");
    if (id === "aviva-priya") setLanguage("ml");
    else setLanguage("en");
  };

  const canScan = text.trim().length > 40;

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
    <div className="container" style={{ padding: "44px 20px 80px" }}>
      <p className="eyebrow">Step one</p>
      <h1 style={{ fontSize: "clamp(26px,4vw,38px)", marginTop: 12 }}>
        Show us what they sent you.
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "60ch" }}>
        Paste the denial letter exactly as you received it, or drop the document.
        The more of the letter you include, the sharper the case we can build.
      </p>

      <div className="split" style={{ marginTop: 30 }}>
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
              {ukInsurers.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            {insurer && insurerPolicies[insurer] && (
              <p style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.55, color: "var(--text-dim)" }}>
                We hold their real policy wording.{" "}
                <Link href={`/policy/${insurerPolicies[insurer].id}`} style={{ color: "var(--amber-deep)", fontWeight: 700, textDecoration: "underline" }}>
                  Read it here →
                </Link>{" "}
                Every point we give you is checked against it.
              </p>
            )}
          </div>

          <div className="field">
            <label>The language you'll speak in the debate</label>
            <select className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {appConfig.languages.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
            <p style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 6, lineHeight: 1.5 }}>
              Speak naturally. The rep hears it in English and you see both versions.
            </p>
          </div>

          <Link href="/voices" className="voice-card" style={{ display: "block" }}>
            <p className="voice-title">Who speaks for you? →</p>
            <p className="voice-sub">
              A friendly voice is ready to say your lines. Or visit the Voices
              tab and clone your own, so the call happens in your voice.
            </p>
          </Link>

          <button className="btn btn-primary" disabled={!canScan} onClick={go}>
            Scan my letter →
          </button>

          <div style={{ borderTop: "1px dashed var(--paper-line)", paddingTop: 18 }}>
            <p style={{ fontSize: 13, fontWeight: 800, color: "var(--text-dim)", marginBottom: 12 }}>
              Want to see it working first?
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {sampleCases.map((s) => (
                <button key={s.id} className="sample-card" onClick={() => loadSample(s.id)}>
                  <span className="sample-avatar" style={{ background: `hsl(${s.insurerHue} 45% 45%)` }}>
                    {s.persona[0]}
                  </span>
                  <span>
                    <span className="t" style={{ display: "block" }}>{s.label}</span>
                    <span className="s">{s.persona}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
