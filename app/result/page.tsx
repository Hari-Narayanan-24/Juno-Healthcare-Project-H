"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store";
import { sampleCases } from "@/lib/samples";
import { openCase, saveCase } from "@/lib/caseClient";

export default function ResultPage() {
  const router = useRouter();
  const { session, update, reset, hydrated } = useSession();
  const [copied, setCopied] = useState(false);

  // Arriving here means the call is over: silence anything still talking.
  useEffect(() => {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }, []);

  // The tab is always alive: with no finished call yet, the demo
  // case's completed result loads itself, saved to the database too.
  useEffect(() => {
    if (!hydrated) return;
    if (!session.outcome || !session.analysis) {
      const demo = sampleCases[0];
      const startedAt = Date.now() - 142000;
      const endedAt = Date.now();
      (async () => {
        const caseNumber = await openCase({
          letterText: demo.letterText,
          insurer: demo.insurer,
          language: "ml",
          sampleId: demo.id,
          analysis: demo.analysis,
        });
        if (caseNumber) {
          await saveCase(caseNumber, {
            transcript: demo.debate,
            outcome: demo.outcome,
            startedAt,
            endedAt,
            status: "closed",
          });
        }
        update({
          letterText: demo.letterText,
          insurer: demo.insurer,
          sampleId: demo.id,
          language: "ml",
          analysis: demo.analysis,
          transcript: demo.debate,
          outcome: demo.outcome,
          startedAt,
          endedAt,
          caseNumber,
        });
      })();
      return;
    }
    // a finished call always ends up saved and closed in the database
    if (session.caseNumber) {
      saveCase(session.caseNumber, {
        transcript: session.transcript,
        outcome: session.outcome,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        status: "closed",
      });
    }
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

  const who = (role: string) =>
    role === "you" ? "You" : role === "rep" ? "The rep" : "Coach";
  const whoColor = (role: string) =>
    role === "you" ? "var(--amber)" : role === "rep" ? "var(--clay)" : "var(--sage)";

  const copyLetter = async () => {
    try {
      await navigator.clipboard.writeText(o.appealLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const download = (name: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = name;
    el.click();
    URL.revokeObjectURL(url);
  };

  const downloadRecord = () => {
    const lines = session.transcript.map((t, i) => {
      const orig = t.original ? `\n    (original) ${t.original}` : "";
      return `[${stamp(i)}] ${who(t.role).toUpperCase()}: ${t.text}${orig}`;
    });
    download(
      "recourse-call-record.txt",
      `RECOURSE CALL RECORD\n${a.insurer}${a.claimRef ? ` · Claim ${a.claimRef}` : ""}\n${new Date().toLocaleString()}\n\n${lines.join("\n\n")}\n\nOUTCOME: ${o.status}\n${o.recovered}\n`
    );
  };

  return (
    <div className="container fade-in" style={{ padding: "60px 24px 90px" }}>
      <div className="verdict">
        <span className="eyebrow" style={{ position: "relative" }}>
          Case closed{session.caseNumber ? ` · ${session.caseNumber}` : ""}
        </span>
        <h2 style={{ marginTop: 12 }}>
          You recovered <span className="amount">{a.amount || o.recovered}</span> from {a.insurer}.
        </h2>
        <p className="sub">{o.summary}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap", position: "relative" }}>
          <button className="btn btn-primary btn-sm" onClick={downloadRecord}>
            ⬇ Download call record
          </button>
          <button
            className="btn btn-sm"
            style={{ background: "rgba(255,255,255,0.12)", color: "var(--ink)" }}
            onClick={copyLetter}
          >
            {copied ? "✓ Copied" : "Copy appeal letter"}
          </button>
        </div>
      </div>

      <div className="result-grid" style={{ marginTop: 24 }}>
        <div>
          <p className="section-label" style={{ color: "var(--text-dim)", marginBottom: 12 }}>
            Full recording
          </p>
          <div className="card" style={{ padding: "8px 20px" }}>
            {session.transcript.map((t, i) => (
              <div key={i} className="tape-item">
                <span className="tape-time">{t.duration || stamp(i)}</span>
                <div className="tape-body">
                  <div className="who" style={{ color: whoColor(t.role) }}>{who(t.role)}</div>
                  <p>
                    {t.original && <em style={{ color: "var(--text-faint)" }}>{t.original}<br /></em>}
                    {t.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="section-label" style={{ color: "var(--text-dim)", marginBottom: 12 }}>
            Drafted appeal letter
          </p>
          <div className="letter-paper">{o.appealLetter}</div>
          <button
            className="btn btn-primary"
            style={{ marginTop: 14, width: "100%" }}
            onClick={() => download("recourse-appeal-letter.txt", o.appealLetter)}
          >
            Download letter →
          </button>
        </div>
      </div>

      <button
        className="btn btn-ghost"
        style={{ marginTop: 24 }}
        onClick={() => {
          reset();
          router.push("/start");
        }}
      >
        Start another case
      </button>
    </div>
  );
}
