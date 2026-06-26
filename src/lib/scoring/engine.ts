import {
  SUBSCORE_WEIGHTS,
  SUBSCORE_ORDER,
  type SubscoreKey,
  matchLabel,
} from "@/config/scoring";
import { clamp, safeRound } from "@/lib/utils";
import type { Resume } from "@/schemas/resume";
import type { JobDescription } from "@/schemas/jobDescription";
import type { ScoreResult, Subscore, ScoreInsight } from "@/schemas/scoring";
import { computeDeterministic, type DeterministicResult } from "./deterministic";

/**
 * Combine the deterministic baseline with the optional LLM insight into the
 * final ScoreResult. Code owns the mechanical subscores; the model is allowed
 * to set only the three semantic ones (skill, experience, impact) and to add
 * rationales and the summary. Weights and the overall total are computed here,
 * never by the model, so the headline number is always reproducible.
 */

const SEMANTIC_KEYS: SubscoreKey[] = ["skill", "experience", "impact"];

export function buildScore(
  resume: Resume,
  jd: JobDescription,
  insight: ScoreInsight | null,
): { result: ScoreResult; deterministic: DeterministicResult } {
  const det = computeDeterministic(resume, jd);

  const rationaleMap = new Map<SubscoreKey, string>();
  if (insight) {
    for (const r of insight.rationales) rationaleMap.set(r.key, r.text);
  }

  const subscores: Subscore[] = SUBSCORE_ORDER.map((key) => {
    const base = det.subscores[key];
    let score = base.score;

    if (insight && SEMANTIC_KEYS.includes(key)) {
      const llmScore =
        key === "skill"
          ? insight.skill_score
          : key === "experience"
            ? insight.experience_score
            : insight.impact_score;
      // Trust the model on semantics, but keep it in range.
      score = clamp(safeRound(llmScore), 0, 100);
    }

    return {
      key,
      score,
      rationale: rationaleMap.get(key) || base.rationale,
      matched: base.matched,
      missing: base.missing,
    };
  });

  // Semantic matches the model found let us shorten the "missing must-have" gap.
  const semantic = new Set((insight?.semantic_skill_matches ?? []).map((s) => s.toLowerCase()));
  const stillMissingMust = det.missing_must_have.filter((s) => !semantic.has(s.toLowerCase()));
  const stillMissingPref = det.missing_preferred.filter((s) => !semantic.has(s.toLowerCase()));

  const overall = clamp(
    safeRound(
      subscores.reduce((sum, s) => sum + s.score * SUBSCORE_WEIGHTS[s.key], 0) / 100,
    ),
    0,
    100,
  );

  const result: ScoreResult = {
    overall,
    label: matchLabel(overall),
    subscores,
    missing_must_have: stillMissingMust,
    missing_preferred: stillMissingPref,
    missing_keywords: det.missing_keywords,
    summary: insight?.summary || defaultSummary(overall, stillMissingMust),
  };

  return { result, deterministic: det };
}

function defaultSummary(overall: number, missingMust: string[]): string {
  const label = matchLabel(overall).toLowerCase();
  if (missingMust.length === 0) {
    return `This is a ${label} match (${overall}/100). Your resume covers the required skills; focus on sharpening impact and keywords.`;
  }
  return `This is a ${label} match (${overall}/100). The biggest gaps are: ${missingMust
    .slice(0, 5)
    .join(", ")}. Address those first.`;
}
