import Link from "next/link";
import { notFound } from "next/navigation";
import { getPolicyMarkdown, policyCatalog, PolicyId } from "@/lib/rag";

export function generateStaticParams() {
  return Object.keys(policyCatalog).map((id) => ({ id }));
}

/** Tiny markdown renderer for headings, bold, italics, paragraphs. */
function renderMd(md: string) {
  const blocks = md.split(/\n{2,}/);
  return blocks.map((block, i) => {
    const b = block.trim();
    const inline = (s: string) =>
      s
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");
    if (b.startsWith("### "))
      return <h3 key={i} dangerouslySetInnerHTML={{ __html: inline(b.slice(4)) }} />;
    if (b.startsWith("## "))
      return <h2 key={i} dangerouslySetInnerHTML={{ __html: inline(b.slice(3)) }} />;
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
    <div className="container fade-in" style={{ padding: "60px 24px 90px", maxWidth: 820 }}>
      <p className="eyebrow">The document we check every claim against</p>
      <h1 style={{ fontSize: "clamp(24px,4vw,34px)", margin: "12px 0 6px" }}>
        {meta.insurer} — {meta.policyName.split(" (")[0]}
      </h1>
      <p style={{ color: "var(--text-dim)", fontSize: 14.5 }}>
        Ingested into the policy store, clause by clause. Nothing here is generated.
      </p>

      <article className="policy-doc card" style={{ marginTop: 18 }}>
        {renderMd(md)}
      </article>

      <div style={{ display: "flex", gap: 12, marginTop: 26, flexWrap: "wrap" }}>
        <Link href="/start" className="btn btn-primary">I have a letter from them →</Link>
        <Link href="/" className="btn btn-ghost">Back home</Link>
        <a href={meta.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
          View the original PDF ↗
        </a>
      </div>
    </div>
  );
}
