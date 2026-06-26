import { getDocumentProxy } from "unpdf";
import type { Resume, Project } from "@/schemas/resume";
import type { JobDescription } from "@/schemas/jobDescription";
import { jdToText } from "@/schemas/jobDescription";

/**
 * Two-page fitting for the exported resume.
 *
 * A professional resume is two pages, never three. Two things make that happen
 * here, in order:
 *
 *   1. Relevance selection: projects are ranked by how well they overlap the job
 *      posting and the weakest ones are dropped first, so what survives is the
 *      work that actually matches the role. Experience and activity bullets are
 *      capped so a single role cannot run away with the page.
 *
 *   2. Verified trimming: the PDF is rendered, its real page count is read back
 *      with unpdf, and if it still spills past two pages the least valuable
 *      content is removed one unit at a time and it is re-rendered, until it fits.
 *
 * Nothing here invents content. It only decides what to leave out.
 */

const STOPWORDS = new Set([
  "the", "and", "for", "with", "you", "your", "our", "are", "will", "have", "has", "this", "that",
  "from", "into", "their", "they", "them", "was", "were", "been", "being", "all", "any", "can",
  "able", "across", "within", "while", "who", "via", "per", "etc", "including", "include",
  "experience", "work", "working", "role", "team", "teams", "ability", "strong", "years",
]);

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (t) => t.length > 2 && !STOPWORDS.has(t),
  );
}

function jobTermSet(job: JobDescription): Set<string> {
  return new Set(tokens(jdToText(job)));
}

function overlapScore(text: string, jobTerms: Set<string>): number {
  let hits = 0;
  for (const t of new Set(tokens(text))) if (jobTerms.has(t)) hits++;
  return hits;
}

function projectText(p: Project): string {
  return [p.name, p.description, ...p.bullets, ...p.technologies].join(" ");
}

export interface FitOptions {
  /** Keep at most this many projects, the most job-relevant ones. */
  maxProjects?: number;
  /** Cap bullets on any single experience role. */
  maxBulletsPerRole?: number;
  /** Cap bullets on any single activity. */
  maxActivityBullets?: number;
}

/**
 * Deterministic first pass: rank projects by job relevance and keep the top
 * few, then cap bullet counts. Pure; returns a new resume and never mutates the
 * input. Used for both PDF and DOCX so the two exports stay consistent.
 */
export function selectRelevantContent(
  resume: Resume,
  job: JobDescription,
  opts: FitOptions = {},
): Resume {
  const { maxProjects = 3, maxBulletsPerRole = 6, maxActivityBullets = 2 } = opts;
  const jobTerms = jobTermSet(job);
  const r: Resume = structuredClone(resume);

  if (r.projects.length > maxProjects) {
    const ranked = r.projects
      .map((p, i) => ({ p, i, score: overlapScore(projectText(p), jobTerms) }))
      .sort((a, b) => b.score - a.score || a.i - b.i)
      .slice(0, maxProjects)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.p);
    r.projects = ranked;
  }

  for (const e of r.experience) {
    if (e.bullets.length > maxBulletsPerRole) e.bullets = e.bullets.slice(0, maxBulletsPerRole);
  }
  for (const a of r.activities) {
    if (a.bullets.length > maxActivityBullets) a.bullets = a.bullets.slice(0, maxActivityBullets);
  }
  return r;
}

/** Read the real page count of a rendered PDF. Falls back to 1 if unreadable. */
async function countPdfPages(buffer: Buffer): Promise<number> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    return pdf.numPages;
  } catch {
    return 1;
  }
}

/** Drop the lowest job-overlap bullet from a single role. */
function dropWeakestBullet(role: { bullets: string[] }, jobTerms: Set<string>): void {
  let worst = role.bullets.length - 1;
  let worstScore = Infinity;
  role.bullets.forEach((b, i) => {
    const s = overlapScore(b, jobTerms);
    if (s < worstScore) {
      worstScore = s;
      worst = i;
    }
  });
  role.bullets.splice(worst, 1);
}

/** Drop the single least job-relevant project. */
function dropWeakestProject(r: Resume, jobTerms: Set<string>): void {
  let worst = 0;
  let worstScore = Infinity;
  r.projects.forEach((p, i) => {
    const s = overlapScore(projectText(p), jobTerms);
    if (s < worstScore) {
      worstScore = s;
      worst = i;
    }
  });
  r.projects.splice(worst, 1);
}

/** The longest experience role that still has more than `floor` bullets, or null. */
function longestRoleOver(r: Resume, floor: number) {
  const over = r.experience
    .filter((e) => e.bullets.length > floor)
    .sort((a, b) => b.bullets.length - a.bullets.length);
  return over[0] ?? null;
}

/**
 * Remove the single least valuable unit of content, in resume-writing priority
 * order. Returns false when there is nothing left to safely trim.
 *
 * The order protects what matters on a tailored resume: work history stays, the
 * most job-relevant projects stay, and the cuts come from over-long bullet lists
 * and low-relevance extras first.
 *
 *   1. Trim fat: drop the weakest bullet from any role with more than 4 bullets.
 *   2. Drop an activity (lowest-value section).
 *   3. Drop the least-relevant project, but keep the top two.
 *   4. Trim roles down to a floor of 2 bullets.
 *   5. Drop the remaining projects if still needed.
 *   6. Shorten an overlong summary.
 */
function trimOneUnit(r: Resume, jobTerms: Set<string>): boolean {
  const fatRole = longestRoleOver(r, 4);
  if (fatRole) {
    dropWeakestBullet(fatRole, jobTerms);
    return true;
  }

  if (r.activities.length > 0) {
    r.activities.pop();
    return true;
  }

  if (r.projects.length > 2) {
    dropWeakestProject(r, jobTerms);
    return true;
  }

  const leanRole = longestRoleOver(r, 2);
  if (leanRole) {
    dropWeakestBullet(leanRole, jobTerms);
    return true;
  }

  if (r.projects.length > 0) {
    dropWeakestProject(r, jobTerms);
    return true;
  }

  if (r.summary.length > 320) {
    r.summary = r.summary.slice(0, 320).replace(/\s+\S*$/, "");
    return true;
  }

  return false;
}

/**
 * Render the resume to PDF and guarantee it fits within `maxPages`. Starts from
 * the relevance-selected resume, then trims and re-renders until the real page
 * count is within budget (or there is nothing left to trim).
 */
export async function renderResumePdfFitted(
  resume: Resume,
  job: JobDescription | null,
  render: (r: Resume) => Promise<Buffer>,
  maxPages = 2,
): Promise<Buffer> {
  const jobTerms = job ? jobTermSet(job) : new Set<string>();

  // First pass: relevance selection plus bullet caps.
  const working: Resume = selectRelevantContent(resume, job ?? emptyJobShape());

  let buffer = await render(working);
  let pages = await countPdfPages(buffer);

  // Bounded loop so a pathological resume cannot spin forever.
  let guard = 0;
  while (pages > maxPages && guard < 40) {
    const changed = trimOneUnit(working, jobTerms);
    if (!changed) break;
    buffer = await render(working);
    pages = await countPdfPages(buffer);
    guard++;
  }

  return buffer;
}

/** Minimal empty job used when no posting is supplied (selection becomes count-only). */
function emptyJobShape(): JobDescription {
  return {
    company: "",
    title: "",
    location: "",
    seniority: "",
    years_experience: null,
    must_have_skills: [],
    preferred_skills: [],
    tools: [],
    responsibilities: [],
    industry_keywords: [],
    education_requirements: [],
    certifications: [],
    parse_warnings: [],
  };
}
