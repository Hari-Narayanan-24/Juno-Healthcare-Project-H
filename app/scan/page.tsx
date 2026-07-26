"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { AnalysisResult } from "@/lib/types";
import { sampleCases } from "@/lib/samples";
import { openCase } from "@/lib/caseClient";

const SCAN_LINES = [
  "Reading their letter, line by line…",
  "Pinning down the reason they gave…",
  "Opening their own policy handbook…",
  "Matching what it means against their clauses…",
  "Weighing how good your case really is…",
];

export default function ScanPage() {
  const router = useRouter();
  const { session, update, hydrated } = useSession();
  const [phase, setPhase] = useState<"scanning" | "done">("scanning");
  const [lineIdx, setLineIdx] = useState(0);
  const [analysis, setAnalysis] = useState<AnalysisResult | undefined>(session.analysis);
  const [meterVal, setMeterVal] = useState(0);
  const requested = useRef(false);

  useEffect(() => {
    if (!hydrated) return;
    if (session.analysis) {
      setAnalysis(session.analysis);
      setPhase("done");
      setMeterVal(session.analysis.recoveryChance);
      return;
    }
    if (requested.current) return;
    requested.current = true;

    // No letter yet? The tab stays alive: the demo case loads itself.
    const seed = !session.letterText;
    const demo = sampleCases[0];
    const letterText = seed ? demo.letterText : session.letterText;
    const insurer = seed ? demo.insurer : session.insurer;
    const sampleId = seed ? demo.id : session.sampleId;
    if (seed) {
      update({
        letterText,
        insurer,
        sampleId,
        language: "ml",
        transcript: [],
        outcome: undefined,
        analysis: undefined,
      });
    }

    const ticker = setInterval(
      () => setLineIdx((i) => Math.min(i + 1, SCAN_LINES.length - 1)),
      900
    );
    const started = Date.now();

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ letterText, insurer, sampleId }),
    })
      .then((r) => r.json())
      .then(async (a: AnalysisResult) => {
        // every conversation opens a numbered case in the database
        const caseNumber =
          session.caseNumber ||
          (await openCase({
            letterText,
            insurer,
            language: seed ? "ml" : session.language,
            sampleId: sampleId || undefined,
            analysis: a,
          }));
        const wait = Math.max(0, 3600 - (Date.now() - started));
        setTimeout(() => {
          clearInterval(ticker);
          setAnalysis(a);
          update({ analysis: a, caseNumber });
          setPhase("done");
          setTimeout(() => setMeterVal(a.recoveryChance), 150);
        }, wait);
      })
      .catch(() => {
        clearInterval(ticker);
        router.replace("/start");
      });

    return () => clearInterval(ticker);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!hydrated) return null;

  if (phase === "scanning") {
    return (
      <div className="container fade-in" style={{ padding: "60px 24px 90px" }}>
        <div style={{ maxWidth: 720 }}>
          <p className="eyebrow">Having a proper look</p>
          <h1 style={{ fontSize: "clamp(24px,4vw,34px)", marginTop: 12 }}>
            Reading it the way an assessor should have.
          </h1>
          <div
            className="scanline-wrap"
            style={{
              marginTop: 26, background: "var(--paper-raised)", border: "1px solid var(--paper-line)",
              padding: 22, fontFamily: "var(--font-mono)", fontSize: 12.5, lineHeight: 1.8,
              color: "var(--text-faint)", maxHeight: 220, overflow: "hidden", whiteSpace: "pre-wrap",
            }}
          >
            <div className="scanline" />
            {(session.letterText || sampleCases[0].letterText).slice(0, 600)}
          </div>
          <p style={{ marginTop: 22, fontSize: 14.5, fontWeight: 600, color: "var(--ink)" }} aria-live="polite">
            <span
              style={{
                display: "inline-block", width: 8, height: 8, borderRadius: "50%",
                background: "var(--amber)", marginRight: 9, animation: "blinkDot 1.4s ease-in-out infinite",
              }}
            />
            {SCAN_LINES[lineIdx]}
          </p>
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  const circumference = 2 * Math.PI * 70;

  const verdictLabel =
    analysis.verdict === "claimable"
      ? "Reclaim possible — the policy backs you"
      : analysis.verdict === "not-claimable"
        ? "Honest answer: the policy excludes this"
        : "Worth disputing — evidence will decide it";
  const verdictDenied = analysis.verdict === "not-claimable";

  return (
    <div className="container fade-in" style={{ padding: "60px 24px 90px" }}>
      <div className="fade-in">
        <span
          style={{
            display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700,
            color: verdictDenied ? "var(--clay)" : "var(--amber)",
            background: verdictDenied ? "var(--clay-soft)" : "rgba(200,255,77,0.1)",
            borderRadius: 999, padding: "9px 16px",
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "currentColor" }} />
          {verdictLabel}
        </span>
        <p style={{ fontSize: 15, lineHeight: 1.7, color: "var(--ink-soft)", marginTop: 16, maxWidth: "68ch" }}>
          {analysis.verdictReason}
        </p>
      </div>

      <div style={{ display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap", marginTop: 30 }} className="fade-in">
        <div style={{ position: "relative", width: 158, height: 158, flexShrink: 0 }}>
          <svg width="158" height="158" viewBox="0 0 158 158" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="79" cy="79" r="70" fill="none" stroke="var(--paper-line)" strokeWidth="11" />
            <circle
              cx="79" cy="79" r="70" fill="none" stroke="var(--amber)" strokeWidth="11" strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference - (circumference * meterVal) / 100}
              style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.3,0.8,0.3,1)" }}
            />
          </svg>
          <div
            style={{
              position: "absolute", inset: 0, display: "grid", placeItems: "center",
              fontFamily: "var(--font-display)", fontSize: 40, fontWeight: 700,
              fontVariantNumeric: "tabular-nums", color: "var(--ink)",
            }}
          >
            {meterVal}
            <small style={{ fontSize: 15, color: "var(--text-dim)", fontWeight: 700 }}>%</small>
          </div>
        </div>
        <div style={{ flex: "1 1 300px" }}>
          <p className="section-label" style={{ color: "var(--text-dim)" }}>
            Your chance of getting this money back
          </p>
          <h1 style={{ fontSize: "clamp(24px,3.6vw,32px)", marginTop: 10 }}>{analysis.recoveryLabel}</h1>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <span className="chip chip-denied">✕ {analysis.denialReason.slice(0, 60)}{analysis.denialReason.length > 60 ? "…" : ""}</span>
            {analysis.amount && <span className="chip chip-amber">{analysis.amount} at stake</span>}
            {analysis.claimRef && (
              <span className="chip" style={{ background: "var(--paper-chip)", color: "var(--text-dim)" }}>
                Ref {analysis.claimRef}
              </span>
            )}
          </div>
        </div>
        {!verdictDenied && (
          <button className="btn btn-primary" onClick={() => router.push("/call")}>
            Take it to them →
          </button>
        )}
      </div>

      <div style={{ marginTop: 48 }}>
        <p className="section-label" style={{ color: "var(--text-dim)" }}>
          What's working in your favour, strongest first
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 18 }}>
          {analysis.leverage.map((l, i) => (
            <div key={i} className={`lev-card ${l.strength === "strongest" ? "strongest" : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
              <div className="lev-head">
                <h3>{l.title}</h3>
                <span className={`chip ${l.strength === "strongest" ? "chip-amber" : "chip-clause"}`}>
                  {l.strength === "strongest" ? "★ Strongest" : l.source}
                </span>
              </div>
              <p className="detail" style={{ color: "var(--text)" }}>{l.detail}</p>
              {l.quote && (
                <div
                  style={{
                    marginTop: 12, padding: "12px 16px", background: "var(--paper-deep)",
                    borderRadius: 12, fontSize: 13, lineHeight: 1.65, color: "var(--text-dim)", fontStyle: "italic",
                  }}
                >
                  Their own words: “{l.quote}”
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
