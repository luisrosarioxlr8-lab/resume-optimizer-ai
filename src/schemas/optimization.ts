import { z } from "zod";
import { ResumeSchema } from "./resume";

/**
 * Optimization schema. The output of the optimize step.
 *
 * Truthfulness is the whole game here. Every proposed change is typed so the UI
 * can enforce the rule that nothing fabricated reaches the exported resume:
 *
 *   - "safe_rewrite": grounded in the original text. Rephrasing, tightening,
 *     surfacing a metric the user already wrote, adding a keyword the user's
 *     experience clearly supports. Applied automatically.
 *
 *   - "needs_confirmation": would add a claim not provable from the resume
 *     (a number, a tool, a responsibility). Shown to the user and NEVER written
 *     into the export until they explicitly accept it.
 */

export const ChangeTypeEnum = z.enum(["safe_rewrite", "needs_confirmation"]);
export type ChangeType = z.infer<typeof ChangeTypeEnum>;

export const BulletRewriteSchema = z.object({
  /** Locates the bullet: which section, which item, which bullet index. */
  section: z.enum(["experience", "projects", "activities"]),
  item_index: z.number().int().min(0),
  bullet_index: z.number().int().min(0),
  original: z.string(),
  rewritten: z.string(),
  change_type: ChangeTypeEnum,
  /** Why this is better, one line. */
  rationale: z.string().default(""),
  /** For needs_confirmation: the unverified claim the user must confirm true. */
  assumption: z.string().default(""),
});

export const SummaryRewriteSchema = z.object({
  original: z.string().default(""),
  rewritten: z.string(),
  change_type: ChangeTypeEnum,
  rationale: z.string().default(""),
  assumption: z.string().default(""),
});

export const SkillSuggestionSchema = z.object({
  skill: z.string(),
  /** Where in the resume evidence for this skill already exists. */
  evidence: z.string().default(""),
  change_type: ChangeTypeEnum,
});

export const OptimizationSchema = z.object({
  /** The optimized resume with all safe_rewrites already applied. */
  optimized_resume: ResumeSchema,
  summary_rewrite: SummaryRewriteSchema.nullable().default(null),
  bullet_rewrites: z.array(BulletRewriteSchema).default([]),
  /** Skills worth adding to the skills section, evidence-backed. */
  skill_suggestions: z.array(SkillSuggestionSchema).default([]),
  /** Plain-language overview of what changed and what still needs confirmation. */
  notes: z.string().default(""),
});

export type BulletRewrite = z.infer<typeof BulletRewriteSchema>;
export type SummaryRewrite = z.infer<typeof SummaryRewriteSchema>;
export type SkillSuggestion = z.infer<typeof SkillSuggestionSchema>;
export type Optimization = z.infer<typeof OptimizationSchema>;

/**
 * LLM-facing optimization output: rewrites only, no full resume. Server code
 * applies the safe_rewrites to a clone of the original to build optimized_resume,
 * so the model can never silently rewrite the user's actual history.
 */
export const OptimizationLLMSchema = OptimizationSchema.omit({
  optimized_resume: true,
});

export type OptimizationLLM = z.infer<typeof OptimizationLLMSchema>;

export const CoverLetterSchema = z.object({
  /**
   * Business-letter header. These three are filled by server code from the job
   * posting and the current date, not by the model, so the date is always real
   * and the company and position are never fabricated.
   */
  date: z.string().default(""),
  /** Recipient block lines, e.g. ["Hiring Team", "Acme Corp"]. */
  recipient_lines: z.array(z.string()).default([]),
  /** Subject line, e.g. "Re: Financial Analyst III". */
  subject: z.string().default(""),
  greeting: z.string().default(""),
  body_paragraphs: z.array(z.string()).default([]),
  closing: z.string().default(""),
  /** Anything the user should verify before sending. */
  warnings: z.array(z.string()).default([]),
});

export type CoverLetter = z.infer<typeof CoverLetterSchema>;
