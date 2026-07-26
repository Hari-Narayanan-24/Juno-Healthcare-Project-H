"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { AnalysisResult } from "@/lib/types";

const SCAN_LINES = [
  "Reading their letter, line by line…",
  "Pinning down the reason they gave…",
  "Opening their own policy handbook…",
  "Matching what it means against their clauses…",
  "Weighing how good your case really is…",
];

function Meter({ value }: { value: number }) {
  const r = 66;
  const c = 2 * Math.PI * r;
  return (
    <div className="meter">
      <svg width="158" height="158" viewBox="0 0 158 158">
        <circle cx="79" cy="79" r={r} fill="none" stroke="var(--paper-line)" strokeWidth="11" />
        <circle
          cx="79" cy="79" r={r} fill="none"
          stroke={value >= 65 ? "var(--sage)" : value >= 40 ? "var(--amber)" : "var(--clay)"}
          strokeWidth="11" strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
          style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(0.3,0.8,0.3,1)" }}
        />
      </svg>
      <div className="val">
        {value}
        <small>%</small>
      </div>
    </div>
  );
}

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
    if (!session.letterText) {
      router.replace("/start");
      return;
    }
    if (session.analysis) {
      setAnalysis(session.analysis);
      setPhase("done");
      setMeterVal(session.analysis.recoveryChance);
      return;
    }
    if (requested.current) return;
    requested.current = true;

    const ticker = setInterval(
      () => setLineIdx((i) => Math.min(i + 1, SCAN_LINES.length - 1)),
      900
    );
    const started = Date.now();

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        letterText: session.letterText,
        insurer: session.insurer,
        sampleId: session.sampleId,
      }),
    })
      .then((r) => r.json())
      .then((a: AnalysisResult) => {
        const wait = Math.max(0, 3600 - (Date.now() - started));
        setTimeout(() => {
          clearInterval(ticker);
          setAnalysis(a);
          update({ analysis: a });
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
      <div className="container" style={{ padding: "60px 20px", maxWidth: 720 }}>
        <p className="eyebrow">Having a proper look</p>
        <h1 style={{ fontSize: "clamp(24px,4vw,34px)", marginTop: 12 }}>
          Reading it the way an assessor should have.
        </h1>
        <div className="scanline-wrap card" style={{ marginTop: 28, fontFamily: "var(--font-mono)", fontSize: 12.5, lineHeight: 1.8, color: "var(--text-dim)", maxHeight: 300, overflow: "hidden", whiteSpace: "pre-wrap" }}>
          <div className="scanline" />
          {session.letterText.slice(0, 900)}
        </div>
        <p style={{ marginTop: 22, fontSize: 14.5, color: "var(--ink)", fontWeight: 600 }} aria-live="polite">
          <span className="rec-dot" style={{ display: "inline-block", marginRight: 9, background: "var(--amber)" }} />
          {SCAN_LINES[lineIdx]}
        </p>
      </div>
    );
  }

  if (!analysis) return null;

  const verdictStyles: Record<string, { label: string; cls: string }> = {
    claimable: { label: "Good news. The policy backs you", cls: "" },
    disputable: { label: "Worth disputing. Evidence will decide it", cls: "" },
    "not-claimable": { label: "Honest answer: the policy excludes this", cls: "denied" },
  };
  const v = verdictStyles[analysis.verdict] || verdictStyles.disputable;

  return (
    <div className="container" style={{ padding: "44px 20px 90px" }}>
      <div className="fade-in" style={{ marginBottom: 28 }}>
        <span className={`stamp ${v.cls}`}>{v.label}</span>
        <p style={{ fontSize: 15, lineHeight: 1.7, color: "var(--text)", marginTop: 14, maxWidth: "68ch" }}>
          {analysis.verdictReason}
        </p>
      </div>

      <div style={{ display: "flex", gap: 28, alignItems: "center", flexWrap: "wrap" }} className="fade-in">
        <Meter value={meterVal} />
        <div style={{ flex: "1 1 300px" }}>
          <p className="eyebrow">Your chance of getting this money back</p>
          <h1 style={{ fontSize: "clamp(24px,3.6vw,34px)", marginTop: 10 }}>{analysis.recoveryLabel}</h1>
          <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            <span className="chip chip-denied">✕ {analysis.denialReason.slice(0, 64)}{analysis.denialReason.length > 64 ? "…" : ""}</span>
            {analysis.amount && <span className="chip chip-amber">{analysis.amount} at stake</span>}
            {analysis.claimRef && <span className="chip chip-clause">Ref {analysis.claimRef}</span>}
          </div>
        </div>
        {analysis.verdict !== "not-claimable" && (
          <button className="btn btn-primary" onClick={() => router.push("/call")}>
            Take it to them →
          </button>
        )}
      </div>

      <div style={{ marginTop: 44 }}>
        <p className="eyebrow">What's working in your favour, strongest first</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 18 }}>
          {analysis.leverage.map((l, i) => (
            <div key={i} className={`lev-card ${l.strength === "strongest" ? "strongest" : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
              <div className="lev-head">
                <h3>{l.title}</h3>
                <span className={`chip ${l.strength === "strongest" ? "chip-amber" : "chip-clause"}`}>
                  {l.strength === "strongest" ? "★ Strongest" : l.source}
                </span>
              </div>
              <p className="detail">{l.detail}</p>
              {l.quote && <div className="quote">Their own words: “{l.quote}”</div>}
            </div>
          ))}
        </div>
      </div>

      {analysis.policyMatches && analysis.policyMatches.length > 0 && (
        <div style={{ marginTop: 44 }}>
          <p className="eyebrow">Checked against their own handbook</p>
          <p style={{ fontSize: 14, color: "var(--text-dim)", marginTop: 10, maxWidth: "62ch", lineHeight: 1.65 }}>
            These clauses come straight from <strong style={{ color: "var(--ink)" }}>{analysis.policyName}</strong>,
            matched by meaning, not word overlap. Nothing here is made up. You can read every word yourself.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginTop: 16 }}>
            {analysis.policyMatches.map((m, i) => (
              <div key={i} className="side-clause" style={{ fontSize: 13 }}>
                <span className="src">{m.section}</span>
                {m.text.length > 260 ? m.text.slice(0, 260) + "…" : m.text}
              </div>
            ))}
          </div>
          {analysis.policyId && (
            <Link href={`/policy/${analysis.policyId}`} className="btn btn-ghost btn-sm" style={{ marginTop: 16 }}>
              Read the full handbook →
            </Link>
          )}
        </div>
      )}

      {analysis.verdict !== "not-claimable" ? (
        <div className="card card-lift" style={{ marginTop: 34, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 300px" }}>
            <p style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--amber-deep)", fontWeight: 700 }}>
              Your coach suggests opening with
            </p>
            <p style={{ fontSize: 16.5, lineHeight: 1.6, color: "var(--ink)", marginTop: 8, fontWeight: 500 }}>
              “{analysis.suggestedOpening}”
            </p>
          </div>
          <button className="btn btn-amber" onClick={() => router.push("/call")}>
            Make the call
          </button>
        </div>
      ) : (
        <div className="card" style={{ marginTop: 34 }}>
          <h3 style={{ fontSize: 17 }}>What you can still do</h3>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: "var(--text-dim)", marginTop: 8, maxWidth: "66ch" }}>
            We won't coach you into a dispute the policy doesn't support. That
            wastes your time and credibility. You can still ask the insurer to
            confirm the exact clause in writing, check whether a different
            benefit line applies, or get a free steer from Citizens Advice. If
            new evidence emerges, run the letter through again.
          </p>
        </div>
      )}
    </div>
  );
}
