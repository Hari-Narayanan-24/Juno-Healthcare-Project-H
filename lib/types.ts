export type Role = "you" | "rep" | "coach";

export interface DebateTurn {
  role: Role;
  /** What was said (English). For "you" turns this is what gets sent to the rep. */
  text: string;
  /** Original speech when the user spoke another language */
  original?: string;
  /** Language code of the original speech */
  lang?: string;
  /** Policy clause / law backing this turn (coach turns) */
  clause?: string;
  /** Coach card headline, e.g. "They dodged the clause — press again" */
  label?: string;
  /** Voice-note length like "0:14" */
  duration?: string;
  /** True when the turn was typed rather than spoken */
  typed?: boolean;
  /** True when your AI agent produced this line, false when you spoke it yourself */
  byAgent?: boolean;
}

export interface LeveragePoint {
  strength: "strongest" | "strong" | "supporting";
  title: string;
  detail: string;
  source: string; // e.g. "Policy §4.2" or "ICOBS 8.1"
  quote?: string; // exact wording pulled from the user's document
}

/** The scanner's verdict: is this denial worth fighting? */
export type ClaimVerdict = "claimable" | "disputable" | "not-claimable";

/** What the scanner produces from the user's pasted/uploaded letter */
export interface AnalysisResult {
  insurer: string;
  plan?: string;
  claimRef?: string;
  amount?: string;
  amountNumber?: number;
  denialReason: string;
  /** The headline answer: can this be reclaimed? */
  verdict: ClaimVerdict;
  /** Plain-English reason, grounded in the policy wording */
  verdictReason: string;
  /** 0–100 estimated chance of recovering something */
  recoveryChance: number;
  recoveryLabel: string; // e.g. "Strong case — worth disputing"
  leverage: LeveragePoint[];
  /** The line the coach suggests you open the call with */
  suggestedOpening: string;
  /** Where this analysis came from */
  mode: "live-llm" | "sample" | "template";
  /** Clauses retrieved from the insurer's actual policy handbook */
  policyMatches?: { section: string; text: string }[];
  /** Which handbook they were validated against */
  policyName?: string;
  policyId?: string;
}

/** A ready-made sample the user can load with one click */
export interface SampleCase {
  id: string;
  label: string; // "Aviva — physiotherapy denied as pre-existing"
  insurer: string;
  insurerHue: number;
  persona: string; // "Priya, 34 — speaks Malayalam"
  letterText: string; // the full denial letter, loads into the input box
  analysis: AnalysisResult;
  /** Scripted debate used when no LLM key is present */
  debate: DebateTurn[];
  outcome: SessionOutcome;
}

export interface SessionOutcome {
  status: string;
  recovered: string;
  summary: string;
  nextSteps: string[];
  appealLetter: string;
}

/** The user's own voice, cloned so the agent can speak as them */
export interface UserVoice {
  /** base64 of the recorded sample, kept locally for preview */
  sampleB64?: string;
  sampleMime?: string;
  /** ElevenLabs voice id once the clone is created (needs API key) */
  voiceId?: string;
  /** true when a sample is recorded and ready to clone on key arrival */
  ready?: boolean;
}

/** Everything the running session knows, kept in sessionStorage */
export interface CaseSession {
  /** Number assigned when the conversation starts, e.g. RC-2026-0001 */
  caseNumber?: string;
  letterText: string;
  fileName?: string;
  insurer: string;
  language: string; // spoken language code for push-to-talk
  sampleId?: string; // set when a sample was loaded
  analysis?: AnalysisResult;
  transcript: DebateTurn[];
  startedAt?: number;
  endedAt?: number;
  outcome?: SessionOutcome;
  voice?: UserVoice;
}
