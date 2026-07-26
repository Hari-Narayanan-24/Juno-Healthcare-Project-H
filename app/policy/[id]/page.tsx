import Link from "next/link";
import { notFound } from "next/navigation";
import { getPolicyMarkdown, policyCatalog, PolicyId } from "@/lib/rag";

export function generateStaticParams() {
  return Object.keys(policyCatalog).map((id) => ({ id }));
}

/** Tiny markdown renderer — headings, bold, italics, paragraphs. */
function renderMd(md: string) {
  const blocks = md.split(/\n{2,}/);
  return blocks.map((block, i) => {
    const b = block.trim();
    const inline = (s: string) =>
      s
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");
    if (b.startsWith("### "))
      return <h3 key={i} id={`s${i}`} dangerouslySetInnerHTML={{ __html: inline(b.slice(4)) }} />;
    if (b.startsWith("## "))
      return <h2 key={i} id={`s${i}`} dangerouslySetInnerHTML={{ __html: inline(b.slice(3)) }} />;
    if (b.startsWith("# "))
      return <h1 key={i} dangerouslySetInnerHTML={{ __html: inline(b.slice(2)) }} />;
    return <p key={i} dangerouslySetInnerHTML={{ __html: inline(b) }} />;
  });
}

export default async function PolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(id in policyCatalog)) notFound();
  const pid = id as PolicyId;
  const md = await getPolicyMarkdown(pid);
  const meta = policyCatalog[pid];

  return (
    <div className="container" style={{ padding: "40px 20px 90px", maxWidth: 820 }}>
      <p className="eyebrow">The document we check every claim against</p>
      <h1 style={{ fontSize: "clamp(24px,4vw,34px)", margin: "12px 0 6px" }}>{meta.insurer}</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 14.5 }}>
        {meta.policyName} · ingested into the policy vector store, clause by clause
      </p>

      <div className="card" style={{ marginTop: 18, padding: "16px 20px", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <p style={{ fontSize: 13, lineHeight: 1.6, color: "var(--text-dim)", flex: "1 1 320px" }}>
          {meta.sourceNote} Nothing on this page is generated. Compare it
          against the insurer's original document any time.
        </p>
        <a href={meta.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
          View the original PDF ↗
        </a>
      </div>

      <article className="policy-doc card" style={{ marginTop: 18 }}>
        {renderMd(md)}
      </article>

      <div style={{ display: "flex", gap: 12, marginTop: 26, flexWrap: "wrap" }}>
        <Link href="/start" className="btn btn-primary">I have a letter from them →</Link>
        <Link href="/" className="btn btn-ghost">Back home</Link>
      </div>
    </div>
  );
}
