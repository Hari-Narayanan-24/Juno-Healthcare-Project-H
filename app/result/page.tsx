"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store";

export default function ResultPage() {
  const router = useRouter();
  const { session, reset, hydrated } = useSession();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (hydrated && (!session.outcome || !session.analysis)) router.replace("/start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!hydrated || !session.outcome || !session.analysis) return null;

  const o = session.outcome;
  const a = session.analysis;
  const callSecs = session.endedAt && session.startedAt
    ? Math.max(1, Math.round((session.endedAt - session.startedAt) / 1000))
    : 0;

  const stamp = (i: number) => {
    const s = Math.round(((i + 1) / (session.transcript.length + 1)) * callSecs);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };

  const copyLetter = async () => {
    try {
      await navigator.clipboard.writeText(o.appealLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const downloadTranscript = () => {
    const lines = session.transcript.map((t, i) => {
      const who = t.role === "you" ? "YOU" : t.role === "rep" ? "INSURER REP" : "COACH";
      const orig = t.original ? `\n    (original) ${t.original}` : "";
      return `[${stamp(i)}] ${who}: ${t.text}${orig}`;
    });
    const blob = new Blob(
      [
        `RECOURSE CALL RECORD\n${a.insurer}${a.claimRef ? ` · Claim ${a.claimRef}` : ""}\n${new Date().toLocaleString()}\n\n${lines.join("\n\n")}\n\nOUTCOME: ${o.status}\n${o.recovered}\n`,
      ],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = "recourse-call-record.txt";
    el.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container" style={{ padding: "36px 20px 90px" }}>
      <div className="verdict fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <p className="eyebrow" style={{ color: "var(--amber)" }}>How it ended</p>
          <span className="stamp" style={{ position: "relative" }}>Case reopened</span>
        </div>
        <h2 style={{ marginTop: 12 }}>
          {o.status}, with <span className="amount">{o.recovered}</span>
        </h2>
        <p className="sub">{o.summary}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap", position: "relative" }}>
          <button className="btn btn-amber btn-sm" onClick={downloadTranscript}>
            ⬇ Download call record
          </button>
          <button className="btn btn-sm" style={{ background: "rgba(250,246,239,0.12)", color: "var(--paper)" }} onClick={copyLetter}>
            {copied ? "✓ Copied" : "Copy appeal letter"}
          </button>
        </div>
      </div>

      <div className="result-grid">
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
            <h3 style={{ fontSize: 19 }}>The recording, in full</h3>
            <span className="chip chip-denied">
              <span className="rec-dot" />REC · {String(Math.floor(callSecs / 60)).padStart(2, "0")}:{String(callSecs % 60).padStart(2, "0")}
            </span>
          </div>
          <div style={{ marginTop: 14 }}>
            {session.transcript.map((t, i) => (
              <div key={i} className="tape-item">
                <span className="tape-time">{stamp(i)}</span>
                <div className="tape-body">
                  <span className={`who ${t.role}`}>
                    {t.role === "you" ? "You" : t.role === "rep" ? "Insurer rep" : `Coach${t.label ? `: ${t.label}` : ""}`}
                  </span>
                  <p>
                    {t.original && <em style={{ color: "var(--text-dim)" }}>{t.original}<br /></em>}
                    {t.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="card">
            <h3 style={{ fontSize: 19 }}>What happens next</h3>
            <ol style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              {o.nextSteps.map((s, i) => (
                <li key={i} style={{ display: "flex", gap: 12, fontSize: 14, lineHeight: 1.6 }}>
                  <span style={{ fontFamily: "var(--font-display)", fontStyle: "italic", color: "var(--amber-deep)", fontSize: 18, flexShrink: 0 }}>
                    {["i.", "ii.", "iii.", "iv."][i]}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <p className="eyebrow" style={{ marginBottom: 12 }}>Your appeal letter, drafted</p>
            <div className="letter-paper">{o.appealLetter}</div>
          </div>

          <button
            className="btn btn-ghost"
            onClick={() => {
              reset();
              router.push("/start");
            }}
          >
            Start another case
          </button>
        </div>
      </div>
    </div>
  );
}
