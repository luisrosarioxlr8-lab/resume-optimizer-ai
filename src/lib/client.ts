import type { Resume } from "@/schemas/resume";
import type { JobDescription } from "@/schemas/jobDescription";
import type { ScoreResult } from "@/schemas/scoring";
import type { Optimization, CoverLetter } from "@/schemas/optimization";
import { getAiSettings, type AiSettings } from "./storage";

/**
 * Typed client wrappers around the API routes. Every call attaches the user's
 * provider, key, model, and (for custom endpoints) base URL from browser
 * storage. On a non-2xx response we throw an Error carrying the server's safe
 * message so the UI can show it.
 */

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return typeof data?.error === "string" ? data.error : "Request failed.";
  } catch {
    return "Request failed.";
  }
}

/** Pull AI settings and fail fast if the key for the chosen provider is missing. */
function requireSettings(): AiSettings {
  const settings = getAiSettings();
  if (!settings.apiKey.trim()) {
    throw new Error("Add your API key first.");
  }
  return settings;
}

/** Append provider fields to a multipart form. */
function attachForm(form: FormData, s: AiSettings): void {
  form.set("apiKey", s.apiKey);
  form.set("provider", s.provider);
  form.set("model", s.model);
  form.set("baseUrl", s.baseUrl);
}

export async function parseResumeFile(file: File): Promise<{ resume: Resume; warnings: string[] }> {
  const form = new FormData();
  form.set("kind", "resume");
  attachForm(form, requireSettings());
  form.set("file", file);
  const res = await fetch("/api/parse", { method: "POST", body: form });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function parseResumeText(text: string): Promise<{ resume: Resume; warnings: string[] }> {
  const form = new FormData();
  form.set("kind", "resume");
  attachForm(form, requireSettings());
  form.set("text", text);
  const res = await fetch("/api/parse", { method: "POST", body: form });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function parseJobText(text: string): Promise<{ job: JobDescription; warnings: string[] }> {
  const form = new FormData();
  form.set("kind", "job");
  attachForm(form, requireSettings());
  form.set("text", text);
  const res = await fetch("/api/parse", { method: "POST", body: form });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const s = requireSettings();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      apiKey: s.apiKey,
      provider: s.provider,
      model: s.model,
      baseUrl: s.baseUrl,
      ...body,
    }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export function scoreMatch(resume: Resume, job: JobDescription) {
  return postJson<{ score: ScoreResult; llmRefined: boolean }>("/api/score", { resume, job });
}

export function optimizeResume(resume: Resume, job: JobDescription) {
  return postJson<{ optimization: Optimization }>("/api/optimize", { resume, job });
}

export function writeCoverLetter(resume: Resume, job: JobDescription, notes = "") {
  return postJson<{ coverLetter: CoverLetter }>("/api/cover-letter", { resume, job, notes });
}

/** Request an export and trigger a browser download. No key required. */
export async function downloadExport(opts: {
  format: "pdf" | "docx";
  kind: "resume" | "cover";
  resume: Resume;
  job?: JobDescription | null;
  coverLetter?: CoverLetter | null;
}): Promise<void> {
  const res = await fetch("/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      format: opts.format,
      kind: opts.kind,
      resume: opts.resume,
      job: opts.job ?? null,
      coverLetter: opts.coverLetter ?? null,
    }),
  });
  if (!res.ok) throw new Error(await readError(res));
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename =
    match?.[1] || `${opts.kind === "cover" ? "cover_letter" : "resume"}.${opts.format}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
