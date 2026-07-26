import Link from "next/link";

const HOW_STEPS = [
  {
    n: "1",
    title: "Bring the letter",
    body: "Paste the denial text or drop the document. We know major UK insurers inside out, real policy wording and all.",
  },
  {
    n: "2",
    title: "Get a straight answer",
    body: "The scanner checks the denial against the policy's own clauses and says it plainly: winnable, or not.",
  },
  {
    n: "3",
    title: "Make the call, your way",
    body: "Hold to talk in any language, or type if you prefer. A coach feeds you the next point every turn.",
  },
  {
    n: "4",
    title: "Leave with proof",
    body: "Every word is recorded and transcribed, and you walk away with a ready-to-send appeal letter.",
  },
];

export default function Home() {
  return (
    <div className="container">
      <section className="hero">
        <p className="eyebrow">AI Claims Advocate</p>
        <h1>
          They said no.
          <br />
          <em>Say it back, better.</em>
        </h1>
        <p className="lede">
          Paste the denial letter your insurer sent you. Recourse reads it
          against their own policy wording, tells you honestly whether the
          money is winnable, then sits beside you on the call — in your own
          language, your own voice.
        </p>
        <div className="hero-cta">
          <Link href="/start" className="btn btn-primary">
            Start with your letter →
          </Link>
          <span style={{ fontSize: 13.5, color: "var(--text-faint)" }}>
            No account needed. Works on your phone.
          </span>
        </div>

        <div className="stat-grid">
          <div className="stat-tile">
            <div className="v">£3,240</div>
            <div className="l">avg. amount recovered per case</div>
          </div>
          <div className="stat-tile">
            <div className="v">&lt;10s</div>
            <div className="l">to scan a letter against policy</div>
          </div>
          <div className="stat-tile">
            <div className="v">38</div>
            <div className="l">languages supported on the call</div>
          </div>
        </div>

        <p className="section-label" style={{ marginTop: 64 }}>How it works</p>
        <div className="how-grid" style={{ marginTop: 18, paddingBottom: 90 }}>
          {HOW_STEPS.map((step, i) => (
            <div key={step.n} className="how-card fade-in" style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="n">{step.n}</div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
