"use client";

import type React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Resume } from "@/schemas/resume";
import type { JobDescription } from "@/schemas/jobDescription";
import type { ScoreResult } from "@/schemas/scoring";
import type {
  Optimization,
  CoverLetter,
  BulletRewrite,
  SummaryRewrite,
  SkillSuggestion,
} from "@/schemas/optimization";
import {
  parseResumeFile,
  parseResumeText,
  parseJobText,
  scoreMatch,
  optimizeResume,
  writeCoverLetter,
  downloadExport,
} from "@/lib/client";
import {
  getProvider,
  setProvider as persistProvider,
  getApiKey,
  setApiKey as persistApiKey,
  getModel,
  setModel as persistModel,
  getBaseUrl,
  setBaseUrl as persistBaseUrl,
  saveAnalysis,
  newId,
} from "@/lib/storage";
import { PROVIDERS, PROVIDER_ORDER, type ProviderId } from "@/config/providers";
import { applyConfirmedBullet } from "@/lib/optimize/apply";
import {
  ScoreGauge,
  SubscorePanel,
  GapPanel,
  RewritePanel,
  CoverLetterView,
} from "@/components/results";

type Busy = null | "analyzing" | "optimizing" | "cover" | "export";

const TEAL_GRAD = "linear-gradient(135deg, #3dd5c8 0%, #20b2a6 55%, #178f85 100%)";

const primaryBtn: React.CSSProperties = {
  background: TEAL_GRAD,
  color: "#fff",
  border: "none",
  borderRadius: 999,
  padding: "0.72rem 1.5rem",
  fontWeight: 600,
  boxShadow: "0 10px 26px -10px rgba(32,178,166,0.55)",
  cursor: "pointer",
};

const ghostBtn: React.CSSProperties = {
  background: "rgba(255,255,255,0.04)",
  color: "#cdd6e6",
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 999,
  padding: "0.72rem 1.4rem",
  fontWeight: 600,
  cursor: "pointer",
};

export default function AnalyzePage() {
  const [provider, setProvider] = useState<ProviderId>("anthropic");
  const [apiKey, setKey] = useState("");
  const [model, setModelState] = useState("");
  const [baseUrl, setBaseUrlState] = useState("");

  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobText, setJobText] = useState("");

  const [resume, setResume] = useState<Resume | null>(null);
  const [job, setJob] = useState<JobDescription | null>(null);
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [optimization, setOptimization] = useState<Optimization | null>(null);
  const [working, setWorking] = useState<Resume | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [coverLetter, setCoverLetter] = useState<CoverLetter | null>(null);

  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  // Load saved provider settings once on mount. These values live in
  // localStorage (browser-only), so they must be read after mount, not in a
  // lazy initializer, or server and client first render disagree and React
  // throws a hydration mismatch. This is a deliberate post-mount sync from an
  // external store, not the cascading-render pattern the rule targets.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const p = getProvider();
    setProvider(p);
    setKey(getApiKey(p));
    setModelState(getModel(p));
    setBaseUrlState(getBaseUrl());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function switchProvider(p: ProviderId) {
    setProvider(p);
    persistProvider(p);
    // Pull this provider's own saved key and model.
    setKey(getApiKey(p));
    setModelState(getModel(p));
  }
  function onKeyChange(value: string) {
    setKey(value);
    persistApiKey(value, provider);
  }
  function onModelChange(value: string) {
    setModelState(value);
    persistModel(value, provider);
  }
  function onBaseUrlChange(value: string) {
    setBaseUrlState(value);
    persistBaseUrl(value);
  }

  const info = PROVIDERS[provider];
  const needsBaseUrl = !!info.customBaseUrl;
  const exportResume = working ?? resume;

  async function handleAnalyze() {
    setError("");
    setWarnings([]);
    if (!apiKey.trim()) {
      setError(`Add your ${info.short} API key first.`);
      return;
    }
    if (needsBaseUrl && !baseUrl.trim()) {
      setError("Add the API base URL for your custom provider.");
      return;
    }
    if (!resumeFile && !resumeText.trim()) {
      setError("Upload a resume file or paste your resume text.");
      return;
    }
    if (!jobText.trim()) {
      setError("Paste the job description.");
      return;
    }
    setBusy("analyzing");
    setOptimization(null);
    setCoverLetter(null);
    setAccepted(new Set());
    try {
      const [resumeRes, jobRes] = await Promise.all([
        resumeFile ? parseResumeFile(resumeFile) : parseResumeText(resumeText),
        parseJobText(jobText),
      ]);
      const collectedWarnings = [
        ...(resumeRes.warnings ?? []),
        ...(jobRes.warnings ?? []),
      ];
      setResume(resumeRes.resume);
      setJob(jobRes.job);
      setWorking(resumeRes.resume);

      const { score: scoreRes } = await scoreMatch(resumeRes.resume, jobRes.job);
      setScore(scoreRes);
      setWarnings(collectedWarnings);

      await saveAnalysis({
        id: newId(),
        createdAt: Date.now(),
        jobTitle: jobRes.job.title,
        company: jobRes.job.company,
        overall: scoreRes.overall,
        label: scoreRes.label,
        resume: resumeRes.resume,
        job: jobRes.job,
        score: scoreRes,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function handleOptimize() {
    if (!resume || !job) return;
    setError("");
    setBusy("optimizing");
    try {
      const { optimization: opt } = await optimizeResume(resume, job);
      setOptimization(opt);
      setWorking(opt.optimized_resume);
      setAccepted(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Optimization failed.");
    } finally {
      setBusy(null);
    }
  }

  async function handleCover() {
    if (!job) return;
    const base = working ?? resume;
    if (!base) return;
    setError("");
    setBusy("cover");
    try {
      const { coverLetter: letter } = await writeCoverLetter(base, job);
      setCoverLetter(letter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cover letter failed.");
    } finally {
      setBusy(null);
    }
  }

  function acceptBullet(rw: BulletRewrite) {
    if (!working) return;
    setWorking(
      applyConfirmedBullet(
        working,
        rw.section,
        rw.item_index,
        rw.bullet_index,
        rw.original,
        rw.rewritten,
      ),
    );
    setAccepted((prev) => new Set(prev).add(`${rw.section}-${rw.item_index}-${rw.bullet_index}`));
  }
  function acceptSummary(sr: SummaryRewrite) {
    if (!working) return;
    setWorking({ ...working, summary: sr.rewritten });
    setAccepted((prev) => new Set(prev).add("summary"));
  }
  function acceptSkill(s: SkillSuggestion) {
    if (!working) return;
    const technical = working.skills.technical.some((x) => x.toLowerCase() === s.skill.toLowerCase())
      ? working.skills.technical
      : [...working.skills.technical, s.skill];
    setWorking({ ...working, skills: { ...working.skills, technical } });
    setAccepted((prev) => new Set(prev).add(`skill-${s.skill}`));
  }

  async function doExport(format: "pdf" | "docx", kind: "resume" | "cover") {
    if (!exportResume) return;
    setError("");
    setBusy("export");
    try {
      await downloadExport({ format, kind, resume: exportResume, job, coverLetter });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="relative z-[1] mx-auto max-w-5xl px-5 py-10">
      <header className="mb-8 flex items-center justify-between">
        <Link
          href="/"
          className="font-display flex items-center gap-2 text-sm text-white/55 transition hover:text-white/90"
        >
          <span
            style={{
              width: 28,
              height: 28,
              background: TEAL_GRAD,
              borderRadius: "50%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.65rem",
              fontWeight: 700,
              color: "#fff",
            }}
          >
            AI
          </span>
          Resume Optimizer AI
        </Link>
        <span className="font-display rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/55">
          {info.short} · {model || info.defaultModel || "custom model"}
        </span>
      </header>

      <ProviderCard
        provider={provider}
        apiKey={apiKey}
        model={model}
        baseUrl={baseUrl}
        needsBaseUrl={needsBaseUrl}
        onProvider={switchProvider}
        onKey={onKeyChange}
        onModel={onModelChange}
        onBaseUrl={onBaseUrlChange}
      />

      <section className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <h2 className="font-display mb-3 text-sm font-semibold text-white/85">1. Your resume</h2>
          <label className="block">
            <span className="text-xs text-white/50">Upload PDF, DOCX, or TXT</span>
            <input
              type="file"
              accept=".pdf,.docx,.doc,.txt,.md"
              onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-white/85 hover:file:bg-white/20"
            />
          </label>
          <p className="my-2.5 text-center text-xs text-white/30">or paste it</p>
          <textarea
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your resume text here..."
            rows={6}
            className="roai-input w-full resize-y p-3 text-sm"
          />
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <h2 className="font-display mb-3 text-sm font-semibold text-white/85">2. Target job</h2>
          <textarea
            value={jobText}
            onChange={(e) => setJobText(e.target.value)}
            placeholder="Paste the full job description here..."
            rows={12}
            className="roai-input w-full resize-y p-3 text-sm"
          />
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          onClick={handleAnalyze}
          disabled={busy !== null}
          className="font-display roai-btn-primary text-sm"
          style={{ ...primaryBtn, opacity: busy !== null ? 0.5 : 1 }}
        >
          {busy === "analyzing" ? "Analyzing..." : "Analyze match"}
        </button>
        {error ? <span className="text-sm text-rose-300">{error}</span> : null}
      </div>

      {warnings.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-3 text-xs text-amber-200/80">
          {warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      ) : null}

      {score ? (
        <section className="mt-10 space-y-8">
          <div className="grid gap-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 md:grid-cols-[200px_1fr]">
            <div className="flex items-center justify-center">
              <ScoreGauge overall={score.overall} label={score.label} />
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-white/90">Job Match Score</h2>
                <span className="font-display rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] uppercase tracking-wide text-white/45">
                  before tailoring
                </span>
              </div>
              <p className="text-sm text-white/65">{score.summary}</p>
              <p className="text-xs text-white/40">
                This is a transparent estimate of fit, not a real employer ATS score (no ATS exposes
                one). It reflects your resume as written. Tailoring it below is how you close the
                gap. Weights and methods are shown per dimension.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  onClick={handleOptimize}
                  disabled={busy !== null}
                  className="font-display roai-btn-primary text-sm"
                  style={{ ...primaryBtn, opacity: busy !== null ? 0.5 : 1 }}
                >
                  {busy === "optimizing" ? "Optimizing..." : "Tailor my resume"}
                </button>
                <button
                  onClick={handleCover}
                  disabled={busy !== null}
                  className="font-display text-sm"
                  style={{ ...ghostBtn, opacity: busy !== null ? 0.5 : 1 }}
                >
                  {busy === "cover" ? "Writing..." : "Generate cover letter"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="font-display mb-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#7fe6db]">
                Score breakdown
              </h3>
              <SubscorePanel score={score} />
            </div>
            <div>
              <h3 className="font-display mb-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#7fe6db]">
                Gaps to close
              </h3>
              <GapPanel score={score} />
            </div>
          </div>

          {optimization ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-[#7fe6db]">
                  Tailored resume
                </h3>
                <ExportButtons
                  busy={busy === "export"}
                  onExport={(f) => doExport(f, "resume")}
                  label="resume"
                />
              </div>
              <RewritePanel
                optimization={optimization}
                acceptedKeys={accepted}
                onAcceptBullet={acceptBullet}
                onAcceptSummary={acceptSummary}
                onAcceptSkill={acceptSkill}
              />
            </div>
          ) : null}

          {coverLetter ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-[#7fe6db]">
                  Cover letter
                </h3>
                <ExportButtons
                  busy={busy === "export"}
                  onExport={(f) => doExport(f, "cover")}
                  label="cover letter"
                />
              </div>
              <CoverLetterView letter={coverLetter} />
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

/* ----------------------------------------------------------- small pieces */

function ProviderCard({
  provider,
  apiKey,
  model,
  baseUrl,
  needsBaseUrl,
  onProvider,
  onKey,
  onModel,
  onBaseUrl,
}: {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
  needsBaseUrl: boolean;
  onProvider: (p: ProviderId) => void;
  onKey: (v: string) => void;
  onModel: (v: string) => void;
  onBaseUrl: (v: string) => void;
}) {
  const [show, setShow] = useState(false);
  const info = PROVIDERS[provider];

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold text-white/85">Model and API key</h2>
        <span className="text-xs text-white/40">Stored only in this browser</span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="text-xs text-white/50">Provider</span>
          <select
            value={provider}
            onChange={(e) => onProvider(e.target.value as ProviderId)}
            className="roai-input mt-1.5 w-full p-2.5 text-sm"
          >
            {PROVIDER_ORDER.map((id) => (
              <option key={id} value={id} className="bg-[#0f1418]">
                {PROVIDERS[id].label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs text-white/50">Model</span>
          {info.customBaseUrl ? (
            <>
              <input
                list="roai-model-options"
                value={model}
                onChange={(e) => onModel(e.target.value)}
                placeholder="model id"
                spellCheck={false}
                className="roai-input mt-1.5 w-full p-2.5 font-mono text-sm"
              />
              <datalist id="roai-model-options">
                {info.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </datalist>
            </>
          ) : (
            <select
              value={model || info.defaultModel}
              onChange={(e) => onModel(e.target.value)}
              className="roai-input mt-1.5 w-full p-2.5 text-sm"
            >
              {info.models.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#0f1418]">
                  {m.label}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

      <label className="mt-4 block">
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/50">{info.short} API key</span>
          <button
            onClick={() => setShow((s) => !s)}
            className="text-xs text-white/40 transition hover:text-white/70"
          >
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <input
          type={show ? "text" : "password"}
          value={apiKey}
          onChange={(e) => onKey(e.target.value)}
          placeholder={info.keyPlaceholder}
          spellCheck={false}
          className="roai-input mt-1.5 w-full p-2.5 font-mono text-sm"
        />
      </label>

      {needsBaseUrl ? (
        <label className="mt-4 block">
          <span className="text-xs text-white/50">API base URL (OpenAI-compatible)</span>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => onBaseUrl(e.target.value)}
            placeholder="https://your-endpoint/v1"
            spellCheck={false}
            className="roai-input mt-1.5 w-full p-2.5 font-mono text-sm"
          />
          <p className="mt-1.5 text-xs text-white/35">
            Works with any OpenAI-compatible endpoint: OpenRouter, Groq, Together, DeepSeek,
            Mistral, a local Ollama, and more.
          </p>
        </label>
      ) : null}

      <p className="mt-3 text-xs text-white/35">
        Your key is sent with each request and never stored on our servers. You pay only for your
        own usage.
        {info.keyUrl ? (
          <>
            {" "}
            Get a {info.short} key at{" "}
            <a
              href={info.keyUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[#7fe6db] underline-offset-2 hover:underline"
            >
              {new URL(info.keyUrl).host}
            </a>
            .
          </>
        ) : null}
      </p>
    </div>
  );
}

function ExportButtons({
  busy,
  onExport,
  label,
}: {
  busy: boolean;
  onExport: (format: "pdf" | "docx") => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="sr-only">Export {label}</span>
      <button
        onClick={() => onExport("pdf")}
        disabled={busy}
        className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white/85 transition hover:bg-white/20 disabled:opacity-40"
      >
        Download PDF
      </button>
      <button
        onClick={() => onExport("docx")}
        disabled={busy}
        className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white/85 transition hover:bg-white/20 disabled:opacity-40"
      >
        Download DOCX
      </button>
    </div>
  );
}
