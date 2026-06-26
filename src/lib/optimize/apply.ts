import type { Resume } from "@/schemas/resume";
import type { Optimization, OptimizationLLM } from "@/schemas/optimization";

/**
 * Turn the model's located rewrites into a full Optimization result.
 *
 * The rule the whole app rests on: only "safe_rewrite" changes are applied to
 * the optimized resume here. "needs_confirmation" changes are passed through
 * untouched so the UI can show them and let the user accept them one by one. The
 * model never gets to mutate the resume directly; this function does, and only
 * for changes it has vouched as grounded in the original text.
 */
export function assembleOptimization(
  original: Resume,
  llm: OptimizationLLM,
): Optimization {
  // Deep clone so we never mutate the caller's resume.
  const optimized: Resume = structuredClone(original);

  // Apply safe summary rewrite.
  if (llm.summary_rewrite && llm.summary_rewrite.change_type === "safe_rewrite") {
    optimized.summary = llm.summary_rewrite.rewritten;
  }

  // Apply safe bullet rewrites by their located coordinates.
  for (const rw of llm.bullet_rewrites) {
    if (rw.change_type !== "safe_rewrite") continue;
    const list =
      rw.section === "experience"
        ? optimized.experience
        : rw.section === "projects"
          ? optimized.projects
          : optimized.activities;
    const item = list[rw.item_index];
    if (!item) continue;
    if (rw.bullet_index < 0 || rw.bullet_index >= item.bullets.length) continue;
    // Guard: only replace if the original we were given still matches, so stale
    // coordinates can never overwrite the wrong line.
    if (item.bullets[rw.bullet_index] === rw.original) {
      item.bullets[rw.bullet_index] = rw.rewritten;
    }
  }

  // Apply safe skill additions (deduped, into technical by default).
  for (const s of llm.skill_suggestions) {
    if (s.change_type !== "safe_rewrite") continue;
    const exists = [
      ...optimized.skills.technical,
      ...optimized.skills.tools,
      ...optimized.skills.languages,
      ...optimized.skills.certifications,
    ].some((x) => x.toLowerCase() === s.skill.toLowerCase());
    if (!exists) optimized.skills.technical.push(s.skill);
  }

  return {
    optimized_resume: optimized,
    summary_rewrite: llm.summary_rewrite,
    bullet_rewrites: llm.bullet_rewrites,
    skill_suggestions: llm.skill_suggestions,
    notes: llm.notes,
  };
}

/**
 * Apply a single user-accepted "needs_confirmation" change to a resume. Called
 * client-side when the user clicks Accept. Returns a new resume; never mutates
 * the input.
 */
export function applyConfirmedBullet(
  resume: Resume,
  section: "experience" | "projects" | "activities",
  itemIndex: number,
  bulletIndex: number,
  original: string,
  rewritten: string,
): Resume {
  const next = structuredClone(resume);
  const list =
    section === "experience"
      ? next.experience
      : section === "projects"
        ? next.projects
        : next.activities;
  const item = list[itemIndex];
  if (item && item.bullets[bulletIndex] === original) {
    item.bullets[bulletIndex] = rewritten;
  }
  return next;
}
