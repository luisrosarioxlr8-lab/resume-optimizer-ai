import { z } from "zod";

/**
 * Canonical Job Description JSON. Produced by the parse step from raw pasted
 * text and consumed by scoring and optimization. Like the resume schema, fields
 * are forgiving because postings are inconsistent.
 */

export const JobDescriptionSchema = z.object({
  company: z.string().default(""),
  title: z.string().default(""),
  location: z.string().default(""),
  /** e.g. "entry", "mid", "senior", "lead", "manager" - free text, normalized loosely. */
  seniority: z.string().default(""),
  /** Whole numbers of years if the posting states one; null when unstated. */
  years_experience: z.number().nullable().default(null),
  must_have_skills: z.array(z.string()).default([]),
  preferred_skills: z.array(z.string()).default([]),
  tools: z.array(z.string()).default([]),
  responsibilities: z.array(z.string()).default([]),
  /** Domain terms an ATS or recruiter scans for (e.g. "FP&A", "NetSuite", "GAAP"). */
  industry_keywords: z.array(z.string()).default([]),
  education_requirements: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  parse_warnings: z.array(z.string()).default([]),
});

export type JobDescription = z.infer<typeof JobDescriptionSchema>;

/** Every skill-like term the resume should ideally cover, deduped and lowercased. */
export function allRequiredTerms(jd: JobDescription): {
  mustHave: string[];
  preferred: string[];
  keywords: string[];
} {
  const norm = (arr: string[]) =>
    Array.from(new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean)));
  return {
    mustHave: norm([...jd.must_have_skills, ...jd.tools]),
    preferred: norm(jd.preferred_skills),
    keywords: norm([...jd.industry_keywords, ...jd.certifications]),
  };
}

/** The job rendered as plain text for keyword extraction. */
export function jdToText(jd: JobDescription): string {
  return [
    jd.title,
    jd.company,
    jd.location,
    jd.seniority,
    ...jd.must_have_skills,
    ...jd.preferred_skills,
    ...jd.tools,
    ...jd.responsibilities,
    ...jd.industry_keywords,
    ...jd.education_requirements,
    ...jd.certifications,
  ]
    .filter(Boolean)
    .join("\n");
}
