import { z } from "zod";

/**
 * Score result schema. The output of the scoring engine and the input to the
 * results dashboard. Every subscore carries its own evidence so the UI can show
 * exactly why a number is what it is - no black boxes.
 */

const SubscoreKeyEnum = z.enum([
  "skill",
  "keyword",
  "experience",
  "impact",
  "atsFormat",
  "education",
  "seniority",
]);

export const SubscoreSchema = z.object({
  key: SubscoreKeyEnum,
  /** 0-100 for this dimension before weighting. */
  score: z.number().min(0).max(100),
  /** Short plain-language reason for the score. */
  rationale: z.string().default(""),
  /** Terms or facts that helped (matched skills, found metrics). */
  matched: z.array(z.string()).default([]),
  /** Terms or facts that hurt (missing must-haves, weak bullets). */
  missing: z.array(z.string()).default([]),
});

export const ScoreResultSchema = z.object({
  /** Weighted overall 0-100. */
  overall: z.number().min(0).max(100),
  /** "Strong" | "Moderate" | "Weak", derived from overall. */
  label: z.string(),
  subscores: z.array(SubscoreSchema),
  /** Required skills from the JD not found in the resume, for the gap panel. */
  missing_must_have: z.array(z.string()).default([]),
  missing_preferred: z.array(z.string()).default([]),
  /** Important JD keywords absent from the resume. */
  missing_keywords: z.array(z.string()).default([]),
  /** Headline guidance, 1-3 sentences. */
  summary: z.string().default(""),
});

export type Subscore = z.infer<typeof SubscoreSchema>;
export type ScoreResult = z.infer<typeof ScoreResultSchema>;

/**
 * LLM-facing scoring insight. The deterministic engine owns the mechanical
 * subscores (keyword, atsFormat, education, seniority). The model contributes
 * the semantic ones - skill equivalence, experience relevance, impact - plus
 * human rationales and the headline summary. Kept small to keep BYOK cost low.
 */
export const RationaleSchema = z.object({
  key: SubscoreKeyEnum,
  text: z.string().default(""),
});

export const ScoreInsightSchema = z.object({
  skill_score: z.number().min(0).max(100),
  experience_score: z.number().min(0).max(100),
  impact_score: z.number().min(0).max(100),
  /** JD skills the resume genuinely covers through equivalent wording. */
  semantic_skill_matches: z.array(z.string()).default([]),
  rationales: z.array(RationaleSchema).default([]),
  summary: z.string().default(""),
});

export type ScoreInsight = z.infer<typeof ScoreInsightSchema>;
