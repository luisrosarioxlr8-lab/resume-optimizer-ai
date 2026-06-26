import { z } from "zod";
import { runStructured } from "@/lib/ai/provider";
import { MAX_TOKENS } from "@/config/providers";
import { ResumeSchema, resumeToText } from "@/schemas/resume";
import { JobDescriptionSchema, jdToText } from "@/schemas/jobDescription";
import { CoverLetterSchema } from "@/schemas/optimization";
import { COVER_LETTER_SYSTEM, COVER_LETTER_TOOL } from "@/lib/prompts";
import { handleRouteError, jsonError, resolveAiConfig } from "@/lib/http";

export const runtime = "nodejs";

const BodySchema = z.object({
  apiKey: z.string().default(""),
  provider: z.unknown().optional(),
  model: z.unknown().optional(),
  baseUrl: z.unknown().optional(),
  resume: ResumeSchema,
  job: JobDescriptionSchema,
  /** Optional extra context the user wants woven in (kept truthful by the prompt). */
  notes: z.string().default(""),
});

/**
 * POST /api/cover-letter
 *
 * Body: { apiKey, provider?, model?, baseUrl?, resume, job, notes? }
 * Returns a CoverLetter grounded in the candidate's real resume.
 */
export async function POST(request: Request) {
  try {
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Invalid request body.", 400);
    }
    const { apiKey, resume, job, notes } = parsed.data;
    const ai = resolveAiConfig(parsed.data);

    if (!apiKey.trim()) {
      return jsonError("Add your API key to continue.", 401);
    }

    const user = [
      "CANDIDATE RESUME:",
      resumeToText(resume),
      "",
      "TARGET JOB:",
      jdToText(job),
      notes ? `\nCANDIDATE NOTES (weave in only if truthful):\n${notes}` : "",
    ].join("\n");

    const letter = await runStructured({
      provider: ai.provider,
      apiKey,
      model: ai.model,
      baseUrl: ai.baseUrl,
      maxTokens: MAX_TOKENS.coverLetter,
      system: COVER_LETTER_SYSTEM,
      user,
      toolName: COVER_LETTER_TOOL.name,
      toolDescription: COVER_LETTER_TOOL.description,
      schema: CoverLetterSchema,
    });

    // Build the letter header in code so the date is real and the company and
    // position come straight from the posting, never invented by the model.
    const today = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const recipientLines = [job.company.trim()].filter(Boolean);
    const subject = job.title.trim() ? `Re: ${job.title.trim()}` : "";

    const coverLetter = {
      ...letter,
      date: today,
      recipient_lines: recipientLines,
      subject,
    };

    return Response.json({ coverLetter });
  } catch (err) {
    return handleRouteError(err);
  }
}
