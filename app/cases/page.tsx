"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store";

interface CaseSummary {
  caseNumber: string;
  createdAt: number;
  updatedAt: number;
  status: "open" | "closed";
  insurer: string;
  amount: string | null;
  verdict: string | null;
  claimRef: string | null;
  recovered: string | null;
  turns: number;
}

export default function CasesPage() {
  const router = useRouter();
  const { update } = useSession();
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [opening, setOpening] = useState("");

  useEffect(() => {
    fetch("/api/cases")
      .then((r) => r.json())
      .then(setCases)
      .catch(() => setCases([]));
  }, []);

  const openCaseRecord = async (num: string) => {
    setOpening(num);
    try {
      const r = await fetch(`/api/cases/${num}`);
      if (!r.ok) return;
      const c = await r.json();
      update({
        caseNumber: c.caseNumber,
        letterText: c.letterText,
        insurer: c.insurer,
        language: c.language || "en",
        sampleId: c.sampleId,
        analysis: c.analysis,
        transcript: c.transcript || [],
        outcome: c.outcome,
        startedAt: c.startedAt,
        endedAt: c.endedAt,
      });
      router.push(c.outcome ? "/result" : "/scan");
    } finally {
      setOpening("");
    }
  };

  return (
    <div className="container fade-in" style={{ padding: "60px 24px 90px", maxWidth: 820 }}>
      <p className="eyebrow">Your cases</p>
      <h1 style={{ fontSize: "clamp(26px,4vw,36px)", marginTop: 12 }}>
        Every conversation, saved and numbered
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 15, lineHeight: 1.7, marginTop: 10, maxWidth: "58ch" }}>
        Each case starts with its own number and everything lives in the
        database: the letter, the analysis, the full call transcript and the
        outcome. Open any of them to pick up right where it ended.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 28 }}>
        {cases === null && (
          <p style={{ fontSize: 13.5, color: "var(--text-faint)" }}>Loading your cases…</p>
        )}
        {cases !== null && cases.length === 0 && (
          <div className="card" style={{ textAlign: "center", padding: 34 }}>
            <p style={{ fontWeight: 700, color: "var(--ink)", fontSize: 15 }}>No cases yet</p>
            <p style={{ fontSize: 13.5, color: "var(--text-dim)", marginTop: 6, lineHeight: 1.6 }}>
              Scan a letter and the case opens itself, numbered and saved.
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: 16 }} onClick={() => router.push("/start")}>
              Start with a letter →
            </button>
          </div>
        )}
        {cases?.map((c) => (
          <div
            key={c.caseNumber}
            className="card"
            style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 20px", flexWrap: "wrap" }}
          >
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15.5, color: "var(--ink)" }}>
                {c.caseNumber}
                <span className={`chip ${c.status === "closed" ? "chip-clause" : "chip-amber"}`} style={{ marginLeft: 10 }}>
                  {c.status === "closed" ? "closed" : "open"}
                </span>
              </p>
              <p style={{ fontSize: 12.5, color: "var(--text-dim)", marginTop: 4 }}>
                {c.insurer}
                {c.claimRef ? ` · claim ${c.claimRef}` : ""}
                {c.amount ? ` · ${c.amount}` : ""}
                {` · ${c.turns} turns · ${new Date(c.createdAt).toLocaleString()}`}
              </p>
              {c.recovered && (
                <p style={{ fontSize: 12.5, color: "var(--sage)", fontWeight: 700, marginTop: 4 }}>
                  {c.recovered}
                </p>
              )}
            </div>
            <button
              className="btn btn-primary btn-sm"
              disabled={opening === c.caseNumber}
              onClick={() => openCaseRecord(c.caseNumber)}
            >
              {opening === c.caseNumber ? "Opening…" : "Open →"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
