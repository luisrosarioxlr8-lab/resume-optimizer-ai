import { describe, it, expect } from "vitest";
import {
  SUBSCORE_WEIGHTS,
  SUBSCORE_ORDER,
  matchLabel,
  assertWeightsSumTo100,
} from "./config/scoring";
import { assembleOptimization, applyConfirmedBullet } from "./lib/optimize/apply";
import type { Resume } from "./schemas/resume";
import type { OptimizationLLM } from "./schemas/optimization";

// Minimal Resume fixture covering only the fields the assembler reads. Cast
// through unknown so we don't have to hand-build the full validated schema.
function makeResume(): Resume {
  return {
    contact: { name: "Ada Lovelace", email: "ada@example.com" },
    summary: "Original summary.",
    experience: [{ title: "Engineer", bullets: ["Built X", "Did Y"] }],
    projects: [],
    activities: [],
    skills: { technical: ["React"], tools: [], languages: [], certifications: [] },
    education: [],
    parse_confidence: 1,
  } as unknown as Resume;
}

describe("scoring config", () => {
  it("weights sum to exactly 100", () => {
    const total = Object.values(SUBSCORE_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBe(100);
    expect(() => assertWeightsSumTo100()).not.toThrow();
  });

  it("SUBSCORE_ORDER lists every weighted key exactly once", () => {
    expect([...SUBSCORE_ORDER].sort()).toEqual(Object.keys(SUBSCORE_WEIGHTS).sort());
  });

  it("matchLabel honors the published thresholds at the boundaries", () => {
    expect(matchLabel(100)).toBe("Strong");
    expect(matchLabel(80)).toBe("Strong");
    expect(matchLabel(79)).toBe("Moderate");
    expect(matchLabel(60)).toBe("Moderate");
    expect(matchLabel(59)).toBe("Weak");
    expect(matchLabel(0)).toBe("Weak");
  });
});

describe("assembleOptimization (the no-fabrication promise)", () => {
  it("applies safe_rewrite bullets and leaves needs_confirmation untouched", () => {
    const llm = {
      summary_rewrite: null,
      bullet_rewrites: [
        { change_type: "safe_rewrite", section: "experience", item_index: 0, bullet_index: 0, original: "Built X", rewritten: "Built X, cut latency 40%" },
        { change_type: "needs_confirmation", section: "experience", item_index: 0, bullet_index: 1, original: "Did Y", rewritten: "Did Y for 10k users" },
      ],
      skill_suggestions: [],
      notes: [],
    } as unknown as OptimizationLLM;
    const out = assembleOptimization(makeResume(), llm);
    expect(out.optimized_resume.experience[0].bullets[0]).toBe("Built X, cut latency 40%");
    expect(out.optimized_resume.experience[0].bullets[1]).toBe("Did Y");
  });

  it("ignores a rewrite whose original no longer matches (stale coordinates)", () => {
    const llm = {
      summary_rewrite: null,
      bullet_rewrites: [
        { change_type: "safe_rewrite", section: "experience", item_index: 0, bullet_index: 0, original: "STALE TEXT", rewritten: "should not land" },
      ],
      skill_suggestions: [],
      notes: [],
    } as unknown as OptimizationLLM;
    const out = assembleOptimization(makeResume(), llm);
    expect(out.optimized_resume.experience[0].bullets[0]).toBe("Built X");
  });

  it("never mutates the original resume", () => {
    const original = makeResume();
    const snapshot = JSON.stringify(original);
    const llm = {
      summary_rewrite: { change_type: "safe_rewrite", original: "Original summary.", rewritten: "New summary." },
      bullet_rewrites: [
        { change_type: "safe_rewrite", section: "experience", item_index: 0, bullet_index: 0, original: "Built X", rewritten: "Built X better" },
      ],
      skill_suggestions: [{ change_type: "safe_rewrite", skill: "TypeScript" }],
      notes: [],
    } as unknown as OptimizationLLM;
    assembleOptimization(original, llm);
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it("applies a safe summary rewrite but not a needs_confirmation one", () => {
    const safe = assembleOptimization(makeResume(), {
      summary_rewrite: { change_type: "safe_rewrite", original: "Original summary.", rewritten: "Tighter summary." },
      bullet_rewrites: [], skill_suggestions: [], notes: [],
    } as unknown as OptimizationLLM);
    expect(safe.optimized_resume.summary).toBe("Tighter summary.");

    const unsafe = assembleOptimization(makeResume(), {
      summary_rewrite: { change_type: "needs_confirmation", original: "Original summary.", rewritten: "Embellished summary." },
      bullet_rewrites: [], skill_suggestions: [], notes: [],
    } as unknown as OptimizationLLM);
    expect(unsafe.optimized_resume.summary).toBe("Original summary.");
  });

  it("adds safe skills, dedupes case-insensitively, skips needs_confirmation", () => {
    const out = assembleOptimization(makeResume(), {
      summary_rewrite: null,
      bullet_rewrites: [],
      skill_suggestions: [
        { change_type: "safe_rewrite", skill: "GraphQL" },
        { change_type: "safe_rewrite", skill: "react" }, // case-dup of existing "React"
        { change_type: "needs_confirmation", skill: "Kubernetes" },
      ],
      notes: [],
    } as unknown as OptimizationLLM);
    const tech = out.optimized_resume.skills.technical;
    expect(tech).toContain("GraphQL");
    expect(tech).not.toContain("Kubernetes");
    expect(tech.filter((s) => s.toLowerCase() === "react").length).toBe(1);
  });

  it("ignores out-of-range coordinates without throwing", () => {
    const run = () => assembleOptimization(makeResume(), {
      summary_rewrite: null,
      bullet_rewrites: [
        { change_type: "safe_rewrite", section: "experience", item_index: 9, bullet_index: 9, original: "x", rewritten: "y" },
      ],
      skill_suggestions: [], notes: [],
    } as unknown as OptimizationLLM);
    expect(run).not.toThrow();
  });
});

describe("applyConfirmedBullet", () => {
  it("applies the change when original matches, returning a new resume", () => {
    const r = makeResume();
    const next = applyConfirmedBullet(r, "experience", 0, 0, "Built X", "Built X, measurable");
    expect(next.experience[0].bullets[0]).toBe("Built X, measurable");
    expect(r.experience[0].bullets[0]).toBe("Built X"); // input left untouched
  });

  it("is a no-op when the original text does not match", () => {
    const r = makeResume();
    const next = applyConfirmedBullet(r, "experience", 0, 0, "WRONG", "should not land");
    expect(next.experience[0].bullets[0]).toBe("Built X");
  });
});
