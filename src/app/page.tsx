import type React from "react";
import Link from "next/link";

/* Design tokens as JS constants so inline styles are guaranteed to apply */
const T = {
  ink:   "#eef2fb",
  ink2:  "#b4bdd2",
  ink3:  "#8b96ad",
  teal:  "#20b2a6",
  tealB: "#3dd5c8",
  tealG: "linear-gradient(135deg, #3dd5c8 0%, #20b2a6 55%, #178f85 100%)",
  line:  "rgba(32,178,166,0.20)",
  lineS: "rgba(255,255,255,0.07)",
  card:  "rgba(255,255,255,0.035)",
  r:     "16px",
  sh:    "0 24px 60px -24px rgba(0,0,0,0.7)",
};

const headingSx: React.CSSProperties = {
  fontFamily: 'var(--font-display), system-ui, sans-serif',
  color: T.ink,
  lineHeight: 1.08,
  letterSpacing: "-0.02em",
  fontWeight: 700,
  margin: 0,
};

const containerSx: React.CSSProperties = {
  maxWidth: 960,
  marginInline: "auto",
  paddingInline: "clamp(1rem, 5vw, 2rem)",
  position: "relative",
  zIndex: 1,
};

const sectionSx: React.CSSProperties = {
  paddingTop: "clamp(4rem, 8vw, 6rem)",
  paddingBottom: "clamp(4rem, 8vw, 6rem)",
};

const eyebrowSx: React.CSSProperties = {
  fontFamily: 'var(--font-display), system-ui, sans-serif',
  fontSize: "0.78rem",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: T.teal,
  marginBottom: "0.6rem",
};

const sectionTitleSx: React.CSSProperties = {
  ...headingSx,
  fontSize: "clamp(1.7rem, 3.5vw, 2.4rem)",
  maxWidth: "32ch",
  marginBottom: "0.6rem",
};

const cardSx: React.CSSProperties = {
  background: T.card,
  border: `1px solid ${T.lineS}`,
  borderRadius: T.r,
  padding: "1.75rem",
  boxShadow: T.sh,
};

const STEPS = [
  {
    n: "01",
    title: "Upload your resume and a job",
    body: "PDF, DOCX, or paste plain text. The job description goes in as text. Nothing is stored on a server.",
  },
  {
    n: "02",
    title: "Get a transparent match score",
    body: "Seven weighted dimensions, each labeled by method. You see exactly what drove your score and where the gaps are.",
  },
  {
    n: "03",
    title: "Optimize and download",
    body: "Accept honest rewrites, generate a cover letter grounded in your real experience, and export both as PDF or DOCX.",
  },
];

const FEATURES = [
  {
    title: "Bring your own API key",
    body: "Use Claude, ChatGPT, Gemini, or any OpenAI-compatible model. Your key lives in your browser, is sent with each request, and is never stored server-side. You pay only for your own usage.",
  },
  {
    title: "Honest by design",
    body: "Every suggested change is typed. Safe rewrites apply automatically. Anything unverifiable is flagged and never exported until you confirm it.",
  },
  {
    title: "Not a fake ATS score",
    body: "No real employer ATS exposes a score to candidates. You get a Job Match Score with a visible methodology, not a black box.",
  },
  {
    title: "Works for any profession",
    body: "Finance, nursing, software, trades, teaching, sales. The scoring and rewrites adapt to the job in front of them.",
  },
];

const WEIGHTS = [
  { dim: "Skills match",        weight: 25, method: "AI + rules" },
  { dim: "Keyword coverage",    weight: 20, method: "Rules"       },
  { dim: "Relevant experience", weight: 20, method: "AI + rules" },
  { dim: "Impact and metrics",  weight: 15, method: "AI + rules" },
  { dim: "ATS-friendly format", weight: 10, method: "Rules"       },
  { dim: "Education fit",       weight: 5,  method: "Rules"       },
  { dim: "Seniority alignment", weight: 5,  method: "Rules"       },
];

export default function Home() {
  return (
    <>
      {/* Pill nav */}
      <nav className="roai-nav" aria-label="Site navigation">
        {/* Brand */}
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
          <span style={{
            width: 34, height: 34,
            background: T.tealG,
            borderRadius: "50%",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "0.75rem", fontWeight: 700,
            color: "#fff", flexShrink: 0,
            fontFamily: 'var(--font-display), system-ui, sans-serif',
          }}>AI</span>
          <span className="roai-nav-brandname" style={{
            fontFamily: 'var(--font-display), system-ui, sans-serif',
            fontWeight: 600, fontSize: "0.9rem", color: T.ink,
          }}>
            Resume Optimizer AI
          </span>
        </Link>

        {/* Links */}
        <ul className="roai-nav-links" style={{
          display: "flex", gap: "0.25rem", listStyle: "none",
          margin: 0, padding: 0, flex: 1, justifyContent: "center",
        }}>
          {[["#how-it-works", "How it works"], ["#features", "Features"], ["#methodology", "Scoring"]].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="roai-nav-link" style={{
                display: "block", padding: "0.4rem 0.75rem",
                borderRadius: 999, fontSize: "0.875rem",
                color: T.ink2, fontWeight: 500,
                fontFamily: 'var(--font-display), system-ui, sans-serif',
                transition: "color 0.2s, background 0.2s",
              }}>{label}</a>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <Link href="/analyze" className="roai-btn-primary" style={{
          display: "inline-flex", alignItems: "center", gap: "0.4rem",
          padding: "0.5rem 1rem",
          background: T.tealG,
          border: "none",
          borderRadius: 999,
          fontSize: "0.85rem", fontWeight: 600,
          color: "#fff",
          textDecoration: "none",
          flexShrink: 0,
          fontFamily: 'var(--font-display), system-ui, sans-serif',
          boxShadow: "0 8px 24px -8px rgba(32,178,166,0.5)",
          cursor: "pointer",
        }}>
          Start free
        </Link>
      </nav>

      {/* Hero */}
      <section id="hero" style={{ ...sectionSx, minHeight: "100svh", display: "flex", alignItems: "center", paddingTop: "6rem" }}>
        <div style={{ ...containerSx, textAlign: "center", width: "100%" }}>

          {/* Badge */}
          <div className="reveal" style={{
            display: "inline-flex", alignItems: "center", gap: "0.55rem",
            padding: "0.35rem 0.9rem 0.35rem 0.45rem",
            background: "rgba(32,178,166,0.10)",
            border: `1px solid ${T.line}`,
            borderRadius: 999,
            fontSize: "0.78rem", fontWeight: 500,
            color: T.teal,
            fontFamily: 'var(--font-display), system-ui, sans-serif',
            marginBottom: "1.4rem",
          }}>
            <span className="roai-ping" style={{
              display: "inline-block",
              width: 7, height: 7,
              borderRadius: "50%",
              background: T.teal,
              flexShrink: 0,
            }} />
            Open source &nbsp;&middot;&nbsp; Bring your own API key &nbsp;&middot;&nbsp; No account needed
          </div>

          {/* Heading */}
          <h1 className="reveal" style={{
            ...headingSx,
            fontSize: "clamp(2.6rem, 6vw, 4.6rem)",
            marginBottom: "1.2rem",
            letterSpacing: "-0.03em",
          }}>
            Tailor your resume to any job,{" "}
            <span style={{ background: T.tealG, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              honestly.
            </span>
          </h1>

          {/* Sub */}
          <p className="reveal" style={{
            maxWidth: "48ch", marginInline: "auto",
            fontSize: "clamp(1rem, 1.4vw, 1.15rem)",
            color: T.ink2, lineHeight: 1.7,
            marginBottom: "1.8rem",
          }}>
            Upload a resume and a job description. Get a transparent Job Match Score,
            evidence-backed rewrites that never fabricate, and a tailored cover letter.
            Download as PDF or DOCX.
          </p>

          {/* Buttons */}
          <div className="reveal" style={{ display: "flex", flexWrap: "wrap", gap: "0.8rem", justifyContent: "center" }}>
            <Link href="/analyze" className="roai-btn-primary" style={{
              display: "inline-flex", alignItems: "center", gap: "0.4rem",
              padding: "0.85rem 1.75rem",
              background: T.tealG,
              border: "none",
              borderRadius: 999,
              fontSize: "1rem", fontWeight: 600,
              color: "#fff",
              textDecoration: "none",
              fontFamily: 'var(--font-display), system-ui, sans-serif',
              boxShadow: "0 8px 24px -8px rgba(32,178,166,0.5)",
              cursor: "pointer",
            }}>
              Optimize my resume
            </Link>
            <a href="https://github.com" className="roai-btn-ghost" style={{
              display: "inline-flex", alignItems: "center",
              padding: "0.85rem 1.75rem",
              background: "transparent",
              border: `1px solid ${T.lineS}`,
              borderRadius: 999,
              fontSize: "1rem", fontWeight: 600,
              color: T.ink2,
              textDecoration: "none",
              fontFamily: 'var(--font-display), system-ui, sans-serif',
              cursor: "pointer",
            }}>
              View on GitHub
            </a>
          </div>

          <p className="reveal" style={{ marginTop: "1.2rem", fontSize: "0.82rem", color: T.ink3 }}>
            No account. No server storage. Your resume and key stay in your browser.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" style={sectionSx}>
        <div style={containerSx}>
          <p className="reveal" style={eyebrowSx}>How it works</p>
          <h2 className="reveal" style={sectionTitleSx}>Three steps from upload to download.</h2>
          <div className="reveal" style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "1rem",
            marginTop: "2.5rem",
          }}>
            {STEPS.map((s) => (
              <div key={s.n} className="roai-card" style={cardSx}>
                <div style={{
                  fontFamily: 'var(--font-display), system-ui, sans-serif',
                  fontSize: "0.75rem", fontWeight: 700,
                  letterSpacing: "0.1em", color: T.teal,
                  marginBottom: "1rem",
                }}>
                  {s.n}
                </div>
                <h3 style={{ ...headingSx, fontSize: "1.05rem", marginBottom: "0.6rem" }}>{s.title}</h3>
                <p style={{ color: T.ink2, fontSize: "0.92rem", lineHeight: 1.65 }}>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" style={sectionSx}>
        <div style={containerSx}>
          <p className="reveal" style={eyebrowSx}>Why it is different</p>
          <h2 className="reveal" style={sectionTitleSx}>Built around honesty, not hype.</h2>
          <div className="reveal" style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "1rem",
            marginTop: "2.5rem",
          }}>
            {FEATURES.map((f) => (
              <div key={f.title} className="roai-card" style={cardSx}>
                <div style={{
                  width: 36, height: 36,
                  background: "rgba(32,178,166,0.12)",
                  border: `1px solid ${T.line}`,
                  borderRadius: 10,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: "1rem",
                }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M3 8l3.5 3.5L13 4.5" stroke="#20b2a6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <h3 style={{ ...headingSx, fontSize: "1.05rem", marginBottom: "0.5rem" }}>{f.title}</h3>
                <p style={{ color: T.ink2, fontSize: "0.92rem", lineHeight: 1.65 }}>{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scoring methodology */}
      <section id="methodology" style={sectionSx}>
        <div style={containerSx}>
          <p className="reveal" style={eyebrowSx}>Scoring methodology</p>
          <h2 className="reveal" style={sectionTitleSx}>Seven dimensions. Every weight visible.</h2>
          <p className="reveal" style={{
            color: T.ink2, fontSize: "0.97rem", lineHeight: 1.7,
            maxWidth: "60ch", marginBottom: "2rem",
          }}>
            Mechanical subscores are computed by code. Semantic subscores come from the language model.
            The headline number is always calculated by code, never by the AI, so it is reproducible.
          </p>

          <div className="reveal roai-card" style={{ ...cardSx, padding: 0, overflow: "hidden" }}>
            <table className="roai-score-table" style={{
              width: "100%", borderCollapse: "collapse",
              fontFamily: 'var(--font-display), system-ui, sans-serif',
              fontSize: "0.9rem",
            }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${T.lineS}` }}>
                  {["Dimension", "Weight", "Method"].map(h => (
                    <th key={h} style={{
                      padding: "0.9rem 1.4rem",
                      textAlign: h === "Dimension" ? "left" : "center",
                      color: T.ink3, fontWeight: 600,
                      fontSize: "0.75rem", letterSpacing: "0.08em",
                      textTransform: "uppercase",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WEIGHTS.map((w) => (
                  <tr key={w.dim}>
                    <td style={{ padding: "0.85rem 1.4rem", color: T.ink, fontWeight: 500 }}>{w.dim}</td>
                    <td style={{ padding: "0.85rem 1.4rem", textAlign: "center" }}>
                      <span style={{
                        display: "inline-block",
                        padding: "0.2rem 0.6rem",
                        background: "rgba(32,178,166,0.12)",
                        border: `1px solid ${T.line}`,
                        borderRadius: 999,
                        fontSize: "0.8rem", fontWeight: 700,
                        color: T.teal,
                      }}>{w.weight}%</span>
                    </td>
                    <td style={{ padding: "0.85rem 1.4rem", textAlign: "center", color: T.ink3, fontSize: "0.85rem" }}>{w.method}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ ...sectionSx, textAlign: "center" }}>
        <div style={containerSx}>
          <h2 className="reveal" style={{ ...headingSx, fontSize: "clamp(2rem, 4vw, 3rem)", marginBottom: "1rem" }}>
            Ready when you are.
          </h2>
          <p className="reveal" style={{
            color: T.ink2, fontSize: "1.05rem", lineHeight: 1.7,
            maxWidth: "44ch", marginInline: "auto", marginBottom: "2rem",
          }}>
            Bring your own API key and the job you want. It takes about a minute.
          </p>
          <div className="reveal">
            <Link href="/analyze" className="roai-btn-primary" style={{
              display: "inline-flex", alignItems: "center",
              padding: "0.95rem 2.2rem",
              background: T.tealG,
              border: "none",
              borderRadius: 999,
              fontSize: "1.05rem", fontWeight: 600,
              color: "#fff",
              textDecoration: "none",
              fontFamily: 'var(--font-display), system-ui, sans-serif',
              boxShadow: "0 8px 24px -8px rgba(32,178,166,0.5)",
              cursor: "pointer",
            }}>
              Start now, no account needed
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: `1px solid ${T.lineS}`,
        paddingTop: "1.8rem",
        paddingBottom: "1.8rem",
      }}>
        <div style={{ ...containerSx, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "1rem", justifyContent: "space-between" }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}>
            <span style={{
              width: 30, height: 30,
              background: T.tealG,
              borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.7rem", fontWeight: 700, color: "#fff",
              fontFamily: 'var(--font-display), system-ui, sans-serif',
            }}>AI</span>
            <span style={{
              fontFamily: 'var(--font-display), system-ui, sans-serif',
              fontWeight: 600, fontSize: "0.85rem", color: T.ink,
            }}>Resume Optimizer AI</span>
          </Link>
          <p style={{ color: T.ink3, fontSize: "0.8rem" }}>
            Open source under the MIT license. Not affiliated with any employer or applicant tracking system.
          </p>
          <a href="https://github.com/luisrosarioxlr8-lab/resume-optimizer-ai" className="roai-btn-ghost" style={{
            display: "inline-flex", alignItems: "center",
            padding: "0.4rem 1rem",
            background: "transparent",
            border: `1px solid ${T.lineS}`,
            borderRadius: 999,
            fontSize: "0.82rem", fontWeight: 600,
            color: T.ink2,
            textDecoration: "none",
            fontFamily: 'var(--font-display), system-ui, sans-serif',
            cursor: "pointer",
          }}>
            GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
