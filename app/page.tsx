import Link from "next/link";

export default function Home() {
  return (
    <div className="container">
      <section className="hero">
        <p className="eyebrow">Your policy. Their denial. Your move.</p>
        <h1 style={{ marginTop: 16 }}>
          They said no.
          <br />
          <em>Say it back, better.</em>
        </h1>
        <p className="lede">
          Paste the denial letter your insurer sent you, or upload the document.
          Recourse reads it against <strong>their own policy wording</strong> and
          tells you honestly whether the money is winnable. Then it sits beside
          you on the call. Speak in your own language, or let your agent run
          the whole thing <strong>in your own cloned voice</strong> while you watch.
        </p>
        <div className="hero-cta">
          <Link href="/start" className="btn btn-primary">
            Start with your letter →
          </Link>
          <span style={{ fontSize: 13.5, color: "var(--text-dim)" }}>
            No account needed. Works on your phone.
          </span>
        </div>
      </section>

      <section style={{ paddingBottom: 90 }}>
        <p className="eyebrow">How it works</p>
        <div className="how-grid">
          <div className="how-card fade-in">
            <div className="n">1</div>
            <h3>Bring the letter</h3>
            <p>
              Paste the denial text or drop the document. We know Aviva and Bupa
              inside out, real policy wording and all.
            </p>
          </div>
          <div className="how-card fade-in" style={{ animationDelay: "0.08s" }}>
            <div className="n">2</div>
            <h3>Get a straight answer</h3>
            <p>
              The scanner checks the denial against the policy's own clauses and
              says it plainly: this is winnable, or it isn't.
            </p>
          </div>
          <div className="how-card fade-in" style={{ animationDelay: "0.16s" }}>
            <div className="n">3</div>
            <h3>Make the call, your way</h3>
            <p>
              Hold to talk in any language. Type if you prefer. Or flip on Auto
              and watch your agent argue it for you, in your voice.
            </p>
          </div>
          <div className="how-card fade-in" style={{ animationDelay: "0.24s" }}>
            <div className="n">4</div>
            <h3>Leave with proof</h3>
            <p>
              Every word is recorded and transcribed, and you walk away with a
              ready-to-send appeal letter.
            </p>
          </div>
        </div>

        <div
          className="card card-lift"
          style={{ marginTop: 40, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}
        >
          <div style={{ flex: "1 1 320px" }}>
            <h3 style={{ fontSize: 20 }}>We argue from their own paperwork</h3>
            <p style={{ fontSize: 14.5, lineHeight: 1.75, color: "var(--text-dim)", marginTop: 8 }}>
              Insurers count on you never reading the policy. We captured the
              real wording of{" "}
              <Link href="/policy/aviva" style={{ color: "var(--amber-deep)", fontWeight: 700, textDecoration: "underline" }}>
                Aviva's Healthier Solutions terms
              </Link>{" "}
              and{" "}
              <Link href="/policy/bupa" style={{ color: "var(--amber-deep)", fontWeight: 700, textDecoration: "underline" }}>
                Bupa's By You policy guide
              </Link>
              , straight from their published documents. When the rep says
              "that's our assessment", you answer with their own words. Read
              them yourself any time; nothing is made up.
            </p>
          </div>
          <Link href="/start" className="btn btn-amber">
            I have a denial letter
          </Link>
        </div>
      </section>
    </div>
  );
}
