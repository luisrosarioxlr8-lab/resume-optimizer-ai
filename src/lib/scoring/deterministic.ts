import type { SubscoreKey } from "@/config/scoring";
import {
  type Resume,
  allSkills,
  allBullets,
  resumeToText,
} from "@/schemas/resume";
import {
  type JobDescription,
  allRequiredTerms,
} from "@/schemas/jobDescription";
import { clamp, safeRound } from "@/lib/utils";

/**
 * Deterministic scoring. Pure functions, no model, no network. Produces a
 * baseline for every subscore plus the gap lists and a compact "hints" string
 * the LLM uses to refine the semantic subscores. Being deterministic, these
 * numbers are reproducible and explainable, which is the honesty promise of the
 * Job Match Score.
 */

export interface DeterministicSubscore {
  score: number;
  matched: string[];
  missing: string[];
  rationale: string;
}

export interface DeterministicResult {
  subscores: Record<SubscoreKey, DeterministicSubscore>;
  missing_must_have: string[];
  missing_preferred: string[];
  missing_keywords: string[];
  hints: string;
}

const ACTION_VERBS = new Set([
  "led","built","created","designed","developed","launched","drove","grew","reduced",
  "increased","improved","managed","delivered","implemented","streamlined","automated",
  "negotiated","analyzed","forecasted","modeled","optimized","owned","scaled",
  "spearheaded","established","generated","saved","cut","accelerated","coordinated",
  "directed","executed","engineered","architected","orchestrated","mentored","trained",
]);

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+#.\s]/g, " ").replace(/\s+/g, " ").trim();
}

function tokens(s: string): Set<string> {
  return new Set(normalize(s).split(" ").filter((t) => t.length > 1));
}

/** Does a (possibly multi-word) term appear in the haystack text? */
function contains(haystack: string, term: string): boolean {
  const t = normalize(term);
  if (!t) return false;
  return normalize(haystack).includes(t);
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 100; // nothing required means nothing missing
  return clamp(safeRound((part / whole) * 100), 0, 100);
}

const STOPWORDS = new Set([
  "and","or","the","a","an","of","to","in","for","with","on","at","by","from",
  "as","is","are","be","this","that","these","those","your","our","their","you",
]);

/** Light suffix stripper so "forecasting" matches "forecast" and "reports" matches "report". */
function stem(t: string): string {
  return t.replace(/(ings?|ed|es|s)$/i, "");
}

function stemmedTokens(s: string): Set<string> {
  return new Set([...tokens(s)].map(stem));
}

/**
 * Fraction of a multi-word term's meaningful tokens that appear in the resume.
 * A phrase like "post-award grant management" earns partial credit instead of an
 * all-or-nothing zero, which mirrors how an ATS tokenizes and keeps keyword
 * coverage honest rather than brutally punishing wording differences.
 */
function termCoverage(resumeTokens: Set<string>, resumeText: string, term: string): number {
  const parts = normalize(term)
    .split(" ")
    .map(stem)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
  if (parts.length === 0) return contains(resumeText, term) ? 1 : 0;
  const hit = parts.filter((p) => resumeTokens.has(p)).length;
  return hit / parts.length;
}

export function computeDeterministic(
  resume: Resume,
  jd: JobDescription,
): DeterministicResult {
  const resumeText = resumeToText(resume);
  const resumeSkillSet = new Set(allSkills(resume));
  const { mustHave, preferred, keywords } = allRequiredTerms(jd);

  const matches = (term: string) =>
    resumeSkillSet.has(term) || contains(resumeText, term);

  // -- skill (baseline; LLM refines with semantic equivalence) --------------
  const mustMatched = mustHave.filter(matches);
  const mustMissing = mustHave.filter((t) => !matches(t));
  const prefMatched = preferred.filter(matches);
  const prefMissing = preferred.filter((t) => !matches(t));
  // Must-haves weigh double preferred in the baseline.
  const skillNum = mustMatched.length * 2 + prefMatched.length;
  const skillDen = mustHave.length * 2 + preferred.length;
  const skillScore = pct(skillNum, skillDen);

  // -- keyword coverage (token-level partial credit, not all-or-nothing) ------
  const resumeTokenSet = stemmedTokens(resumeText);
  const kwCoverage = keywords.map((t) => ({
    term: t,
    frac: termCoverage(resumeTokenSet, resumeText, t),
  }));
  // "Matched" = mostly covered; "missing" = barely present, for the gap panel.
  const kwMatched = kwCoverage.filter((k) => k.frac >= 0.5).map((k) => k.term);
  const kwMissing = kwCoverage.filter((k) => k.frac < 0.34).map((k) => k.term);
  const keywordScore =
    keywords.length === 0
      ? 100
      : clamp(
          safeRound((kwCoverage.reduce((s, k) => s + k.frac, 0) / keywords.length) * 100),
          0,
          100,
        );

  // -- experience relevance (baseline) --------------------------------------
  const respTerms = jd.responsibilities.flatMap((r) => [...tokens(r)]);
  const expText = resume.experience.flatMap((e) => [e.title, ...e.bullets]).join(" ");
  const expTokenSet = tokens(expText);
  const respUnique = new Set(respTerms.filter((t) => t.length > 3));
  const respHit = [...respUnique].filter((t) => expTokenSet.has(t)).length;
  const experienceScore =
    respUnique.size > 0 ? pct(respHit, respUnique.size) : (resume.experience.length > 0 ? 60 : 0);

  // -- impact and metrics ----------------------------------------------------
  const bullets = allBullets(resume);
  const withMetric = bullets.filter((b) => /\d/.test(b)).length;
  const withVerb = bullets.filter((b) => {
    const first = normalize(b).split(" ")[0];
    return ACTION_VERBS.has(first);
  }).length;
  const impactScore =
    bullets.length === 0
      ? 0
      : clamp(
          safeRound(((withMetric / bullets.length) * 0.6 + (withVerb / bullets.length) * 0.4) * 100),
          0,
          100,
        );

  // -- ATS-friendly format (structural completeness from the parse) ---------
  let format = 100;
  const fmtIssues: string[] = [];
  if (!resume.contact.email) { format -= 15; fmtIssues.push("no email found"); }
  if (!resume.contact.name) { format -= 10; fmtIssues.push("no name found"); }
  if (resume.experience.length === 0) { format -= 25; fmtIssues.push("no work experience section"); }
  if (resume.education.length === 0) { format -= 10; fmtIssues.push("no education section"); }
  if (allSkills(resume).length === 0) { format -= 15; fmtIssues.push("no skills section"); }
  const longBullets = bullets.filter((b) => b.length > 240).length;
  if (longBullets > 0) { format -= 5; fmtIssues.push(`${longBullets} overly long bullet(s)`); }
  format = clamp(format, 0, 100) * resume.parse_confidence;
  const atsFormatScore = clamp(safeRound(format), 0, 100);

  // -- education fit ---------------------------------------------------------
  const eduText = resume.education
    .flatMap((e) => [e.degree, e.field, e.school])
    .join(" ");
  const eduReqs = jd.education_requirements;
  const eduMatched = eduReqs.filter((r) => contains(eduText, r) || degreeImplies(eduText, r));
  const educationScore =
    eduReqs.length === 0
      ? (resume.education.length > 0 ? 90 : 70)
      : pct(eduMatched.length, eduReqs.length);

  // -- seniority alignment ---------------------------------------------------
  const seniorityScore = scoreSeniority(resume, jd);

  const subscores: Record<SubscoreKey, DeterministicSubscore> = {
    skill: {
      score: skillScore,
      matched: [...mustMatched, ...prefMatched],
      missing: [...mustMissing, ...prefMissing],
      rationale: `Matched ${mustMatched.length}/${mustHave.length} required and ${prefMatched.length}/${preferred.length} preferred skills by exact wording.`,
    },
    keyword: {
      score: keywordScore,
      matched: kwMatched,
      missing: kwMissing,
      rationale: `Your wording covers about ${keywordScore}% of the posting's key terms (full or partial token overlap on ${kwMatched.length} of ${keywords.length}).`,
    },
    experience: {
      score: experienceScore,
      matched: [],
      missing: [],
      rationale: `Roughly ${experienceScore}% of the job's responsibilities have related language in your experience.`,
    },
    impact: {
      score: impactScore,
      matched: [],
      missing: [],
      rationale: `${withMetric} of ${bullets.length} bullets show numbers; ${withVerb} start with a strong action verb.`,
    },
    atsFormat: {
      score: atsFormatScore,
      matched: [],
      missing: fmtIssues,
      rationale: fmtIssues.length ? `Format notes: ${fmtIssues.join(", ")}.` : "Clean, parseable structure.",
    },
    education: {
      score: educationScore,
      matched: eduMatched,
      missing: eduReqs.filter((r) => !eduMatched.includes(r)),
      rationale: eduReqs.length ? `Met ${eduMatched.length}/${eduReqs.length} stated education requirements.` : "No specific degree required by the posting.",
    },
    seniority: {
      score: seniorityScore,
      matched: [],
      missing: [],
      rationale: seniorityRationale(resume, jd),
    },
  };

  const hints = [
    `Required skills present (exact): ${mustMatched.join(", ") || "none"}`,
    `Required skills missing (exact): ${mustMissing.join(", ") || "none"}`,
    `Preferred present: ${prefMatched.join(", ") || "none"} | missing: ${prefMissing.join(", ") || "none"}`,
    `Missing keywords: ${kwMissing.join(", ") || "none"}`,
    `Bullets with metrics: ${withMetric}/${bullets.length}; with action verbs: ${withVerb}/${bullets.length}`,
    `Baseline scores - skill ${skillScore}, experience ${experienceScore}, impact ${impactScore}`,
  ].join("\n");

  return {
    subscores,
    missing_must_have: mustMissing,
    missing_preferred: prefMissing,
    missing_keywords: kwMissing,
    hints,
  };
}

const DEGREE_RANK: Record<string, number> = {
  associate: 1, bachelor: 2, bachelors: 2, ba: 2, bs: 2, master: 3, masters: 3,
  mba: 3, ma: 3, ms: 3, phd: 4, doctorate: 4,
};

/** A held degree satisfies a requirement of equal or lower rank. */
function degreeImplies(eduText: string, requirement: string): boolean {
  const has = Math.max(
    0,
    ...Object.keys(DEGREE_RANK).filter((k) => contains(eduText, k)).map((k) => DEGREE_RANK[k]),
  );
  const need = Math.max(
    0,
    ...Object.keys(DEGREE_RANK).filter((k) => contains(requirement, k)).map((k) => DEGREE_RANK[k]),
  );
  return need > 0 && has >= need;
}

function estimateYears(resume: Resume): number {
  // Rough: sum spans we can read from start/end years; fall back to role count.
  let years = 0;
  for (const e of resume.experience) {
    const start = (e.start_date.match(/\d{4}/) || [])[0];
    const endRaw = e.current ? `${new Date().getFullYear()}` : e.end_date;
    const end = (endRaw.match(/\d{4}/) || [])[0];
    if (start && end) years += Math.max(0, Number(end) - Number(start));
  }
  if (years === 0) years = resume.experience.length * 2;
  return years;
}

function scoreSeniority(resume: Resume, jd: JobDescription): number {
  if (jd.years_experience == null) return resume.experience.length > 0 ? 80 : 50;
  const have = estimateYears(resume);
  const need = jd.years_experience;
  if (have >= need) return 100;
  if (need === 0) return 100;
  return clamp(safeRound((have / need) * 100), 0, 100);
}

function seniorityRationale(resume: Resume, jd: JobDescription): string {
  if (jd.years_experience == null) return "The posting does not state a years-of-experience bar.";
  return `Job asks for about ${jd.years_experience} years; your history reads as roughly ${estimateYears(resume)}.`;
}
