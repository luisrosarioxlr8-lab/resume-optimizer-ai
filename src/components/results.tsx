"use client";

import {
  SUBSCORE_LABELS,
  SUBSCORE_DESCRIPTIONS,
  SUBSCORE_METHOD,
  SUBSCORE_WEIGHTS,
  type SubscoreKey,
} from "@/config/scoring";
import type { ScoreResult } from "@/schemas/scoring";
import type {
  Optimization,
  BulletRewrite,
  SkillSuggestion,
  SummaryRewrite,
  CoverLetter,
} from "@/schemas/optimization";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------- helpers */

function stripMd(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/_{1,2}(.+?)_{1,2}/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function toneClasses(label: string): { text: string; ring: string; soft: string } {
  if (label === "Strong")
    return {
      text: "text-emerald-300",
      ring: "stroke-emerald-400",
      soft: "bg-emerald-500/10 text-emerald-200 ring-emerald-500/30",
    };
  if (label === "Moderate")
    return {
      text: "text-amber-300",
      ring: "stroke-amber-400",
      soft: "bg-amber-500/10 text-amber-200 ring-amber-500/30",
    };
  return {
    text: "text-rose-300",
    ring: "stroke-rose-400",
    soft: "bg-rose-500/10 text-rose-200 ring-rose-500/30",
  };
}

function barTone(score: number): string {
  if (score >= 80) return "bg-emerald-400";
  if (score >= 60) return "bg-amber-400";
  return "bg-rose-400";
}

const CARD = "rounded-xl border border-white/[0.08] bg-white/[0.03]";

/* ------------------------------------------------------------- score gauge */

export function ScoreGauge({ overall, label }: { overall: number; label: string }) {
  const tone = toneClasses(label);
  const r = 52;
  const circ = 2 * Math.PI * r;
  const dash = (overall / 100) * circ;
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 120 120" className="h-40 w-40 -rotate-90">
          <circle cx="60" cy="60" r={r} className="fill-none stroke-white/10" strokeWidth="10" />
          <circle
            cx="60"
            cy="60"
            r={r}
            className={cn("fill-none transition-all duration-700", tone.ring)}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circ}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("font-display text-4xl font-bold tabular-nums", tone.text)}>
            {overall}
          </span>
          <span className="text-xs text-white/50">out of 100</span>
        </div>
      </div>
      <span
        className={cn(
          "font-display mt-2 rounded-full px-3 py-1 text-sm font-medium ring-1",
          tone.soft,
        )}
      >
        {label} match
      </span>
    </div>
  );
}

/* --------------------------------------------------------- subscore panel */

export function SubscorePanel({ score }: { score: ScoreResult }) {
  return (
    <div className="space-y-3">
      {score.subscores.map((s) => (
        <div key={s.key} className={cn(CARD, "p-5")}>
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-medium text-white/90">
                {SUBSCORE_LABELS[s.key as SubscoreKey]}
              </span>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] uppercase tracking-wide text-white/45">
                {SUBSCORE_WEIGHTS[s.key as SubscoreKey]}% ·{" "}
                {SUBSCORE_METHOD[s.key as SubscoreKey] === "hybrid" ? "AI + rules" : "rules"}
              </span>
            </div>
            <span className="font-display tabular-nums text-lg font-semibold text-white/85">
              {s.score}
            </span>
          </div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={cn("h-full rounded-full transition-all duration-700", barTone(s.score))}
              style={{ width: `${s.score}%` }}
            />
          </div>
          {s.rationale ? <p className="mt-4 text-sm text-white/60">{s.rationale}</p> : null}
          <p className="mt-2.5 text-xs text-white/35">
            {SUBSCORE_DESCRIPTIONS[s.key as SubscoreKey]}
          </p>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- gap panel */

function Chips({ items, tone }: { items: string[]; tone: "rose" | "amber" | "teal" }) {
  const cls =
    tone === "rose"
      ? "bg-rose-500/10 text-rose-200 ring-rose-500/25"
      : tone === "amber"
        ? "bg-amber-500/10 text-amber-200 ring-amber-500/25"
        : "bg-[#20b2a6]/12 text-[#7fe6db] ring-[#20b2a6]/30";
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((t) => (
        <span key={t} className={cn("rounded-full px-2.5 py-1 text-xs ring-1", cls)}>
          {t}
        </span>
      ))}
    </div>
  );
}

export function GapPanel({ score }: { score: ScoreResult }) {
  const nothing =
    score.missing_must_have.length === 0 &&
    score.missing_preferred.length === 0 &&
    score.missing_keywords.length === 0;
  return (
    <div className="space-y-7">
      {nothing ? (
        <div className={cn(CARD, "p-4 text-sm text-emerald-200")}>
          No major gaps detected. Your resume covers this posting well.
        </div>
      ) : null}
      {score.missing_must_have.length > 0 ? (
        <div>
          <h4 className="font-display mb-3.5 text-sm font-medium text-white/75">
            Missing required skills
          </h4>
          <Chips items={score.missing_must_have} tone="rose" />
        </div>
      ) : null}
      {score.missing_preferred.length > 0 ? (
        <div>
          <h4 className="font-display mb-3.5 text-sm font-medium text-white/75">
            Missing preferred skills
          </h4>
          <Chips items={score.missing_preferred} tone="amber" />
        </div>
      ) : null}
      {score.missing_keywords.length > 0 ? (
        <div>
          <h4 className="font-display mb-3.5 text-sm font-medium text-white/75">Missing keywords</h4>
          <Chips items={score.missing_keywords} tone="amber" />
        </div>
      ) : null}
      <p className="text-xs text-white/40">
        Gaps are starting points, not verdicts. Optimizing surfaces real evidence already in your
        resume and tells you which gaps need a true, verifiable addition.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------- rewrite panel */

function SafeBadge() {
  return (
    <span className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ring-1 bg-emerald-500/10 text-emerald-300 ring-emerald-500/30">
      Applied
    </span>
  );
}
function ConfirmBadge() {
  return (
    <span className="rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ring-1 bg-amber-500/10 text-amber-300 ring-amber-500/30">
      Needs your OK
    </span>
  );
}

export function RewritePanel({
  optimization,
  acceptedKeys,
  onAcceptBullet,
  onAcceptSummary,
  onAcceptSkill,
}: {
  optimization: Optimization;
  acceptedKeys: Set<string>;
  onAcceptBullet: (rw: BulletRewrite) => void;
  onAcceptSummary: (sr: SummaryRewrite) => void;
  onAcceptSkill: (s: SkillSuggestion) => void;
}) {
  const sr = optimization.summary_rewrite;
  return (
    <div className="space-y-5">
      {optimization.notes ? (
        <p className={cn(CARD, "p-3.5 text-sm text-white/65")}>{stripMd(optimization.notes)}</p>
      ) : null}

      {sr && sr.rewritten ? (
        <div className={cn(CARD, "p-4")}>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-sm font-medium text-white/80">Summary</span>
            {sr.change_type === "safe_rewrite" ? <SafeBadge /> : <ConfirmBadge />}
          </div>
          <p className="text-sm text-white/40 line-through">{sr.original}</p>
          <p className="mt-1.5 text-sm text-white/90">{sr.rewritten}</p>
          {sr.change_type === "needs_confirmation" ? (
            <ConfirmRow
              assumption={sr.assumption}
              accepted={acceptedKeys.has("summary")}
              onAccept={() => onAcceptSummary(sr)}
            />
          ) : null}
        </div>
      ) : null}

      {optimization.bullet_rewrites.length > 0 ? (
        <div className="space-y-3">
          <h4 className="font-display text-sm font-medium text-white/75">Bullet improvements</h4>
          {optimization.bullet_rewrites.map((rw, i) => {
            const key = `${rw.section}-${rw.item_index}-${rw.bullet_index}`;
            return (
              <div key={i} className={cn(CARD, "p-4")}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-white/40">{rw.section}</span>
                  {rw.change_type === "safe_rewrite" ? <SafeBadge /> : <ConfirmBadge />}
                </div>
                <p className="text-sm text-white/40 line-through">{rw.original}</p>
                <p className="mt-1.5 text-sm text-white/90">{rw.rewritten}</p>
                {rw.rationale ? <p className="mt-1 text-xs text-white/40">{rw.rationale}</p> : null}
                {rw.change_type === "needs_confirmation" ? (
                  <ConfirmRow
                    assumption={rw.assumption}
                    accepted={acceptedKeys.has(key)}
                    onAccept={() => onAcceptBullet(rw)}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {optimization.skill_suggestions.length > 0 ? (
        <div className="space-y-2">
          <h4 className="font-display text-sm font-medium text-white/75">Skills to surface</h4>
          {optimization.skill_suggestions.map((s, i) => {
            const key = `skill-${s.skill}`;
            return (
              <div
                key={i}
                className={cn(CARD, "flex items-center justify-between px-3.5 py-2.5")}
              >
                <div>
                  <span className="text-sm text-white/90">{s.skill}</span>
                  {s.evidence ? (
                    <span className="ml-2 text-xs text-white/40">{s.evidence}</span>
                  ) : null}
                </div>
                {s.change_type === "safe_rewrite" ? (
                  <SafeBadge />
                ) : acceptedKeys.has(key) ? (
                  <span className="text-xs text-emerald-300">Added</span>
                ) : (
                  <button
                    onClick={() => onAcceptSkill(s)}
                    className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 hover:bg-white/20"
                  >
                    Add
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function ConfirmRow({
  assumption,
  accepted,
  onAccept,
}: {
  assumption: string;
  accepted: boolean;
  onAccept: () => void;
}) {
  return (
    <div className="mt-3 flex items-start justify-between gap-3 rounded-lg bg-amber-500/[0.06] p-2.5">
      <p className="text-xs text-amber-200/80">
        {assumption
          ? `Only accept if true: ${assumption}`
          : "Confirm this reflects your real experience."}
      </p>
      {accepted ? (
        <span className="shrink-0 text-xs text-emerald-300">Accepted</span>
      ) : (
        <button
          onClick={onAccept}
          className="shrink-0 rounded-full bg-amber-400/90 px-3 py-1 text-xs font-medium text-black hover:bg-amber-300"
        >
          Accept
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------ cover letter view */

export function CoverLetterView({ letter }: { letter: CoverLetter }) {
  return (
    <div
      className={cn(
        CARD,
        "space-y-3 p-6 text-sm leading-relaxed text-white/80",
      )}
    >
      {letter.warnings.length > 0 ? (
        <div className="rounded-lg bg-amber-500/[0.06] p-3 text-xs text-amber-200/80">
          <p className="mb-1 font-medium">Before you send:</p>
          <ul className="list-inside list-disc space-y-0.5">
            {letter.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {letter.date ? <p className="text-white/70">{letter.date}</p> : null}
      {letter.recipient_lines.length > 0 ? (
        <div className="space-y-0.5 text-white/80">
          {letter.recipient_lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      ) : null}
      {letter.subject ? <p className="font-medium text-white/90">{letter.subject}</p> : null}
      {letter.greeting ? <p>{stripMd(letter.greeting)}</p> : null}
      {letter.body_paragraphs.map((p, i) => (
        <p key={i}>{stripMd(p)}</p>
      ))}
      {letter.closing ? <p>{stripMd(letter.closing)}</p> : null}
    </div>
  );
}
