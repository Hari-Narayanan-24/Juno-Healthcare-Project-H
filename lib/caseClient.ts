"use client";

import { AnalysisResult, DebateTurn, SessionOutcome } from "./types";

/** Client helpers for the case database. Fire-and-forget friendly:
 *  a failed save never breaks the conversation. */

export async function openCase(payload: {
  letterText: string;
  insurer: string;
  language: string;
  sampleId?: string;
  analysis: AnalysisResult;
}): Promise<string | undefined> {
  try {
    const r = await fetch("/api/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) return undefined;
    return (await r.json()).caseNumber as string;
  } catch {
    return undefined;
  }
}

export async function saveCase(
  caseNumber: string,
  patch: {
    transcript?: DebateTurn[];
    outcome?: SessionOutcome;
    startedAt?: number;
    endedAt?: number;
    status?: "open" | "closed";
  }
) {
  try {
    await fetch(`/api/cases/${caseNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  } catch {}
}
