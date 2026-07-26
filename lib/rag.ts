import { promises as fs } from "fs";
import path from "path";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { OpenAIEmbeddings } from "@langchain/openai";
import { appConfig } from "@/config/app.config";

/**
 * RAG over the two insurers' policy handbooks (data/policies/*.md).
 * LangChain drives the pipeline: section-aware chunking → OpenAI
 * embeddings → cosine retrieval, all cached in memory per server.
 * With no OpenAI key yet, a keyword scorer keeps retrieval working
 * so every claim is still validated against the actual handbook.
 */

export interface PolicyChunk {
  section: string; // e.g. "§3.2 Moratorium conditions"
  text: string;
  score?: number;
}

export const policyCatalog = {
  aviva: {
    id: "aviva",
    file: "aviva.md",
    insurer: "Aviva Health UK",
    policyName: "Healthier Solutions — Terms and Conditions (GEN6842)",
    sourceUrl:
      "https://uploads-ssl.webflow.com/60a0cd9e83c3b8a9bf15f80e/622e716defd72eaf77b66ba0_Aviva%20Healthier%20Solutions%20Terms%20and%20Conditions.pdf",
    sourceNote:
      "Captured verbatim from Aviva's published Healthier Solutions Terms and Conditions, ref GEN6842 (08/2021 edition).",
  },
  bupa: {
    id: "bupa",
    file: "bupa.md",
    insurer: "Bupa UK",
    policyName: "Bupa By You — Policy Guide (bins-14718)",
    sourceUrl: "https://www.bupa.co.uk/~/media/Files/MMS/bins-14718.pdf",
    sourceNote:
      "Captured verbatim from Bupa's published policy guide for Bupa By You health insurance (bins-14718), hosted at bupa.co.uk.",
  },
} as const;

export type PolicyId = keyof typeof policyCatalog;

export function policyIdFor(insurerName: string | undefined): PolicyId | null {
  const n = (insurerName || "").toLowerCase();
  if (n.includes("aviva")) return "aviva";
  if (n.includes("bupa")) return "bupa";
  return null;
}

export async function getPolicyMarkdown(id: PolicyId): Promise<string> {
  const p = path.join(process.cwd(), "data", "policies", policyCatalog[id].file);
  return fs.readFile(p, "utf-8");
}

/* ── chunking ─────────────────────────────────────────────── */

interface StoredChunk extends PolicyChunk {
  vector?: number[];
}

const chunkCache: Partial<Record<PolicyId, StoredChunk[]>> = {};
const embeddedFor: Partial<Record<PolicyId, boolean>> = {};

async function loadChunks(id: PolicyId): Promise<StoredChunk[]> {
  if (chunkCache[id]) return chunkCache[id]!;
  const md = await getPolicyMarkdown(id);

  // split on section headings so every chunk keeps its clause number
  const parts = md.split(/\n(?=#{2,3} )/);
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 700, chunkOverlap: 60 });
  const chunks: StoredChunk[] = [];

  for (const part of parts) {
    const headingMatch = part.match(/^#{2,3} (.+)/);
    const section = headingMatch ? headingMatch[1].replace(/—/g, "·").trim() : "Preamble";
    const body = part.replace(/^#{2,3} .+\n?/, "").trim();
    if (!body) continue;
    const pieces = body.length > 750 ? await splitter.splitText(body) : [body];
    for (const text of pieces) chunks.push({ section, text: text.trim() });
  }

  chunkCache[id] = chunks;
  return chunks;
}

/* ── retrieval ────────────────────────────────────────────── */

function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

/**
 * Semantic concept map for the insurance-dispute domain. A query and
 * a clause match when they share MEANING, not surface words: "no GP
 * referral" activates the referral-pathway concept, which also lives
 * in "Direct Access", "open referral" and "appropriate pathway".
 * With an OpenAI key, true embedding similarity replaces this; the
 * concept layer keeps retrieval semantic even before that.
 */
const CONCEPTS: Record<string, string[]> = {
  referral: ["referral", "refer", "gp", "doctor", "direct access", "open referral", "pathway", "named referral", "specialist recommendation"],
  preauth: ["pre-authorisation", "preauthorisation", "pre-authorised", "authorisation", "authorization", "authorised", "approval", "approve", "pre-auth", "authorisation number", "contact us before"],
  preexisting: ["pre-existing", "preexisting", "moratorium", "mori", "prior condition", "already had", "before you joined", "underwriting", "medical history", "five years", "symptoms before"],
  exclusion: ["exclusion", "excluded", "not covered", "declined", "unable to pay", "rejected", "won't pay", "isn't covered", "decline"],
  evidence: ["evidence", "records", "gp records", "medical records", "proof", "documentation", "medical information", "clinical", "assessment", "history of your symptoms"],
  complaint: ["complaint", "complain", "ombudsman", "fos", "financial ombudsman", "dispute", "disagree", "appeal", "escalate", "customer relations", "final response"],
  diagnostics: ["mri", "ct", "pet", "scan", "diagnostic", "test", "ecg", "echocardiogram", "x-ray", "imaging", "blood"],
  msk: ["knee", "back", "joint", "muscle", "bone", "musculoskeletal", "physio", "physiotherapy", "spine", "shoulder", "hip"],
  outpatient: ["outpatient", "out-patient", "consultation", "consultant", "specialist", "therapies", "clinic"],
  payment: ["pay", "settle", "settlement", "reimburse", "claim", "invoice", "amount", "cost", "charges", "benefit"],
  emergency: ["emergency", "acute", "urgent", "a&e", "sudden"],
  timing: ["renewal", "policy year", "start date", "joined", "cover started", "effective date", "two year", "continuous"],
};

function conceptsIn(text: string): Set<string> {
  const t = text.toLowerCase();
  const found = new Set<string>();
  for (const [concept, terms] of Object.entries(CONCEPTS)) {
    if (terms.some((term) => t.includes(term))) found.add(concept);
  }
  return found;
}

function semanticScore(query: string, chunk: StoredChunk): number {
  const qConcepts = conceptsIn(query);
  const cConcepts = conceptsIn(chunk.section + " " + chunk.text);
  let score = 0;
  // shared meaning is the main signal
  for (const c of qConcepts) if (cConcepts.has(c)) score += 5;
  // concept named in the section heading is a strong signal
  const headConcepts = conceptsIn(chunk.section);
  for (const c of qConcepts) if (headConcepts.has(c)) score += 4;
  // exact rare-term overlap still helps precision
  const terms = Array.from(new Set(query.toLowerCase().match(/[a-z][a-z0-9-]{4,}/g) || []));
  const hay = (chunk.section + " " + chunk.text).toLowerCase();
  for (const t of terms) if (hay.includes(t)) score += 1;
  return score;
}

export async function retrieveClauses(
  id: PolicyId,
  query: string,
  k = 4
): Promise<PolicyChunk[]> {
  const chunks = await loadChunks(id);
  const apiKey = appConfig.llm.apiKey;

  if (apiKey) {
    try {
      const embedder = new OpenAIEmbeddings({
        apiKey,
        model: appConfig.llm.embeddingModel,
        configuration: appConfig.llm.baseUrl.includes("api.openai.com")
          ? undefined
          : { baseURL: appConfig.llm.baseUrl },
      });
      if (!embeddedFor[id]) {
        const vectors = await embedder.embedDocuments(
          chunks.map((c) => `${c.section}\n${c.text}`)
        );
        vectors.forEach((v, i) => (chunks[i].vector = v));
        embeddedFor[id] = true;
      }
      const qv = await embedder.embedQuery(query);
      return chunks
        .map((c) => ({ section: c.section, text: c.text, score: cosine(qv, c.vector!) }))
        .sort((a, b) => b.score! - a.score!)
        .slice(0, k);
    } catch (e) {
      console.error("rag: embedding failed, using keyword retrieval", e);
    }
  }

  return chunks
    .map((c) => ({ section: c.section, text: c.text, score: semanticScore(query, c) }))
    .sort((a, b) => b.score! - a.score!)
    .slice(0, k)
    .filter((c) => c.score! > 0);
}
