import { z } from "zod";

/**
 * Canonical Resume JSON. Everything in the app (parsing, scoring, optimization,
 * export) reads and writes this shape. Most fields are optional because real
 * resumes vary wildly across professions and seniority. Arrays default to empty
 * so downstream code never has to null-check.
 *
 * Provenance fields (confidence, source) let the UI flag low-confidence parses
 * and let the optimizer prove that a rewrite is grounded in the original text.
 */

export const SCHEMA_VERSION = 1;

export const ContactSchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  linkedin: z.string().default(""),
  website: z.string().default(""),
  github: z.string().default(""),
});

export const ExperienceSchema = z.object({
  company: z.string().default(""),
  title: z.string().default(""),
  location: z.string().default(""),
  start_date: z.string().default(""),
  end_date: z.string().default(""),
  current: z.boolean().default(false),
  bullets: z.array(z.string()).default([]),
});

export const EducationSchema = z.object({
  school: z.string().default(""),
  degree: z.string().default(""),
  field: z.string().default(""),
  location: z.string().default(""),
  grad_date: z.string().default(""),
  gpa: z.string().default(""),
});

export const ProjectSchema = z.object({
  name: z.string().default(""),
  description: z.string().default(""),
  bullets: z.array(z.string()).default([]),
  technologies: z.array(z.string()).default([]),
  link: z.string().default(""),
});

export const ActivitySchema = z.object({
  organization: z.string().default(""),
  role: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const SkillsSchema = z.object({
  technical: z.array(z.string()).default([]),
  tools: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
});

export const ResumeSchema = z.object({
  schema_version: z.number().default(SCHEMA_VERSION),
  contact: ContactSchema.default(ContactSchema.parse({})),
  summary: z.string().default(""),
  experience: z.array(ExperienceSchema).default([]),
  education: z.array(EducationSchema).default([]),
  skills: SkillsSchema.default(SkillsSchema.parse({})),
  projects: z.array(ProjectSchema).default([]),
  activities: z.array(ActivitySchema).default([]),
  /** 0-1 confidence the parser had in this extraction. */
  parse_confidence: z.number().min(0).max(1).default(1),
  /** Non-fatal notes from parsing (e.g. "phone not found"). */
  parse_warnings: z.array(z.string()).default([]),
});

export type Contact = z.infer<typeof ContactSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type Skills = z.infer<typeof SkillsSchema>;
export type Resume = z.infer<typeof ResumeSchema>;

/** Flatten every skill array into one deduped, lowercased list for matching. */
export function allSkills(resume: Resume): string[] {
  const { technical, tools, languages, certifications } = resume.skills;
  const merged = [...technical, ...tools, ...languages, ...certifications];
  return Array.from(new Set(merged.map((s) => s.trim().toLowerCase()).filter(Boolean)));
}

/** Every bullet across experience, projects, and activities. */
export function allBullets(resume: Resume): string[] {
  return [
    ...resume.experience.flatMap((e) => e.bullets),
    ...resume.projects.flatMap((p) => p.bullets),
    ...resume.activities.flatMap((a) => a.bullets),
  ];
}

/** The full resume rendered as plain text, for keyword and term matching. */
export function resumeToText(resume: Resume): string {
  const parts: string[] = [];
  const c = resume.contact;
  parts.push([c.name, c.location, c.linkedin, c.website, c.github].filter(Boolean).join(" "));
  if (resume.summary) parts.push(resume.summary);
  for (const e of resume.experience) {
    parts.push([e.title, e.company, e.location, e.start_date, e.end_date].filter(Boolean).join(" "));
    parts.push(...e.bullets);
  }
  for (const ed of resume.education) {
    parts.push([ed.degree, ed.field, ed.school, ed.grad_date, ed.gpa].filter(Boolean).join(" "));
  }
  for (const p of resume.projects) {
    parts.push(p.name, p.description, ...p.bullets, ...p.technologies);
  }
  for (const a of resume.activities) {
    parts.push(a.role, a.organization, ...a.bullets);
  }
  parts.push(...resume.skills.technical, ...resume.skills.tools, ...resume.skills.languages, ...resume.skills.certifications);
  return parts.filter(Boolean).join("\n");
}
