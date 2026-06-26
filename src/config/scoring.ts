/**
 * Scoring configuration: the single source of truth for how the Job Match Score
 * is composed. Weights, labels, thresholds, and which subscores are computed
 * deterministically vs with help from the language model.
 *
 * This is deliberately a plain config module (no logic beyond a couple of pure
 * helpers) so the methodology can be shown to users verbatim. Honesty matters:
 * we call this a "Job Match Score", never an "ATS score", because no real
 * employer ATS exposes a number we could reproduce.
 */

export type SubscoreKey =
  | "skill"
  | "keyword"
  | "experience"
  | "impact"
  | "atsFormat"
  | "education"
  | "seniority";

/** Weights must sum to 100. Guarded by assertWeightsSumTo100() below. */
export const SUBSCORE_WEIGHTS: Record<SubscoreKey, number> = {
  skill: 25,
  keyword: 20,
  experience: 20,
  impact: 15,
  atsFormat: 10,
  education: 5,
  seniority: 5,
};

export const SUBSCORE_LABELS: Record<SubscoreKey, string> = {
  skill: "Skills match",
  keyword: "Keyword coverage",
  experience: "Relevant experience",
  impact: "Impact and metrics",
  atsFormat: "ATS-friendly format",
  education: "Education fit",
  seniority: "Seniority alignment",
};

/** One-line explanation shown in the methodology panel under each subscore. */
export const SUBSCORE_DESCRIPTIONS: Record<SubscoreKey, string> = {
  skill:
    "How many required and preferred skills from the job appear in your resume, including close equivalents.",
  keyword:
    "Overlap between important terms in the job description and the language of your resume.",
  experience:
    "How closely your past roles and responsibilities line up with what the job asks for.",
  impact:
    "Whether your bullets show measurable results (numbers, percentages, dollar amounts) and strong action verbs.",
  atsFormat:
    "Whether the resume avoids structures that trip up automated parsers (tables, images, odd characters, missing sections).",
  education:
    "How well your degrees and certifications meet the stated requirements.",
  seniority:
    "Whether your years of experience and scope match the level the job targets.",
};

/** How each subscore is produced, for the transparency panel. */
export const SUBSCORE_METHOD: Record<SubscoreKey, "deterministic" | "hybrid"> = {
  skill: "hybrid", // deterministic intersection + LLM equivalence
  keyword: "deterministic",
  experience: "hybrid",
  impact: "hybrid",
  atsFormat: "deterministic",
  education: "deterministic",
  seniority: "deterministic",
};

export type MatchLabel = "Strong" | "Moderate" | "Weak";

export const MATCH_THRESHOLDS: { label: MatchLabel; min: number }[] = [
  { label: "Strong", min: 80 },
  { label: "Moderate", min: 60 },
  { label: "Weak", min: 0 },
];

/** Map an overall 0-100 score to a human label. */
export function matchLabel(score: number): MatchLabel {
  for (const { label, min } of MATCH_THRESHOLDS) {
    if (score >= min) return label;
  }
  return "Weak";
}

/** Tailwind color token per label, used by the gauge and badges. */
export const MATCH_COLORS: Record<MatchLabel, string> = {
  Strong: "emerald",
  Moderate: "amber",
  Weak: "rose",
};

/**
 * Throws at module load (in dev/tests) if the weights drift away from 100.
 * Keeps the scoring math honest if someone edits a weight later.
 */
export function assertWeightsSumTo100(): void {
  const total = Object.values(SUBSCORE_WEIGHTS).reduce((a, b) => a + b, 0);
  if (total !== 100) {
    throw new Error(
      `SUBSCORE_WEIGHTS must sum to 100, got ${total}. Fix src/config/scoring.ts.`,
    );
  }
}

assertWeightsSumTo100();

export const SUBSCORE_ORDER: SubscoreKey[] = [
  "skill",
  "keyword",
  "experience",
  "impact",
  "atsFormat",
  "education",
  "seniority",
];
