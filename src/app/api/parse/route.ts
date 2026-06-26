import { runStructured } from "@/lib/ai/provider";
import { MAX_TOKENS } from "@/config/providers";
import { extractFromFile, extractFromText } from "@/lib/parsing/extract";
import { ResumeSchema } from "@/schemas/resume";
import { JobDescriptionSchema } from "@/schemas/jobDescription";
import {
  PARSE_RESUME_SYSTEM,
  PARSE_RESUME_TOOL,
  PARSE_JD_SYSTEM,
  PARSE_JD_TOOL,
} from "@/lib/prompts";
import { handleRouteError, jsonError, resolveAiConfig } from "@/lib/http";

// unpdf and mammoth need Node APIs, so pin this route to the Node runtime.
export const runtime = "nodejs";

/**
 * POST /api/parse
 *
 * Accepts multipart form data:
 *   kind:     "resume" | "job"
 *   apiKey:   the user's key (never stored)
 *   provider: "anthropic" | "openai" | "google" | "custom" (optional)
 *   model:    model id (optional; provider default used when blank)
 *   baseUrl:  endpoint for the "custom" provider (optional)
 *   file:     an uploaded PDF/DOCX/TXT (optional)
 *   text:     pasted text (used when no file)
 *
 * Returns { kind, resume? , job?, warnings }.
 */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const kind = String(form.get("kind") || "resume");
    const apiKey = String(form.get("apiKey") || "");
    const ai = resolveAiConfig({
      provider: form.get("provider"),
      model: form.get("model"),
      baseUrl: form.get("baseUrl"),
    });
    const text = String(form.get("text") || "");
    const file = form.get("file");

    if (!apiKey.trim()) {
      return jsonError("Add your API key to continue.", 401);
    }

    const extracted =
      file instanceof File && file.size > 0
        ? await extractFromFile(await file.arrayBuffer(), file.name, file.type)
        : extractFromText(text);

    if (!extracted.text.trim()) {
      return jsonError(
        "We could not read any text from that input. Try pasting the text directly.",
        400,
      );
    }

    const common = {
      provider: ai.provider,
      apiKey,
      model: ai.model,
      baseUrl: ai.baseUrl,
      maxTokens: MAX_TOKENS.parse,
      // Stable extraction: parsing the same text twice should produce the same
      // structure, so the downstream score does not drift between runs.
      temperature: 0,
    };

    if (kind === "job") {
      const job = await runStructured({
        ...common,
        system: PARSE_JD_SYSTEM,
        user: extracted.text,
        toolName: PARSE_JD_TOOL.name,
        toolDescription: PARSE_JD_TOOL.description,
        schema: JobDescriptionSchema,
      });
      job.parse_warnings = [...job.parse_warnings, ...extracted.warnings];
      return Response.json({ kind: "job", job, warnings: extracted.warnings });
    }

    const resume = await runStructured({
      ...common,
      system: PARSE_RESUME_SYSTEM,
      user: extracted.text,
      toolName: PARSE_RESUME_TOOL.name,
      toolDescription: PARSE_RESUME_TOOL.description,
      schema: ResumeSchema,
    });
    resume.parse_warnings = [...resume.parse_warnings, ...extracted.warnings];
    return Response.json({ kind: "resume", resume, warnings: extracted.warnings });
  } catch (err) {
    return handleRouteError(err);
  }
}
