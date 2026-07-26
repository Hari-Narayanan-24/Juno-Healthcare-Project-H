import { promises as fs } from "fs";
import path from "path";
import { AnalysisResult, DebateTurn, SessionOutcome } from "./types";

/**
 * The case database. Every conversation starts life as a numbered
 * case (RC-YYYY-NNNN) and everything about it — the letter, the
 * analysis, the full call transcript, the outcome — lives in one
 * record, retrievable any time from the Cases tab.
 *
 * Storage is a file-backed store at data/cases.json: zero setup,
 * survives restarts, and swaps cleanly for Supabase later (the
 * matching SQL schema already ships in supabase/schema.sql).
 */

export interface StoredCase {
  caseNumber: string;
  createdAt: number;
  updatedAt: number;
  status: "open" | "closed";
  insurer: string;
  language: string;
  sampleId?: string;
  letterText: string;
  analysis: AnalysisResult;
  transcript: DebateTurn[];
  outcome?: SessionOutcome;
  startedAt?: number;
  endedAt?: number;
}

const FILE = path.join(process.cwd(), "data", "cases.json");

async function readAll(): Promise<StoredCase[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf-8"));
  } catch {
    return [];
  }
}

async function writeAll(cases: StoredCase[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(cases, null, 2), "utf-8");
  await fs.rename(tmp, FILE);
}

export async function createCase(
  data: Omit<StoredCase, "caseNumber" | "createdAt" | "updatedAt" | "status" | "transcript"> & {
    transcript?: DebateTurn[];
  }
): Promise<StoredCase> {
  const all = await readAll();
  const year = new Date().getFullYear();
  const seq = all.filter((c) => c.caseNumber.includes(`-${year}-`)).length + 1;
  const record: StoredCase = {
    caseNumber: `RC-${year}-${String(seq).padStart(4, "0")}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    status: "open",
    transcript: [],
    ...data,
  };
  all.push(record);
  await writeAll(all);
  return record;
}

export async function getCase(caseNumber: string): Promise<StoredCase | null> {
  const all = await readAll();
  return all.find((c) => c.caseNumber === caseNumber) || null;
}

export async function updateCase(
  caseNumber: string,
  patch: Partial<StoredCase>
): Promise<StoredCase | null> {
  const all = await readAll();
  const idx = all.findIndex((c) => c.caseNumber === caseNumber);
  if (idx === -1) return null;
  all[idx] = { ...all[idx], ...patch, caseNumber, updatedAt: Date.now() };
  await writeAll(all);
  return all[idx];
}

export async function listCases(): Promise<StoredCase[]> {
  const all = await readAll();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}
