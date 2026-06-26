import { z } from "zod";
import { runStructured, AiError } from "@/lib/ai/provider";
import { MAX_TOKENS } from "@/config/providers";
import { ResumeSchema, resumeToText } from "@/schemas/resume";
import { JobDescriptionSchema, jdToText } from "@/schemas/jobDescription";
import { ScoreInsightSchema } from "@/schemas/scoring";
import { computeDeterministic } from "@/lib/scoring/deterministic";
import { buildScore } from "@/lib/scoring/engine";
import { SCORE_SYSTEM, SCORE_TOOL, buildScoreUserContent } from "@/lib/prompts";
import { handleRouteError, jsonError, resolveAiConfig } from "@/lib/http";

export const runtime = "nodejs";

const BodySchema = z.object({
  apiKey: z.string().default(""),
  provider: z.unknown().optional(),
  model: z.unknown().optional(),
  baseUrl: z.unknown().optional(),
  resume: ResumeSchema,
  job: JobDescriptionSchema,
});

/**
 * POST /api/score
 *
 * Body: { apiKey, provider?, model?, baseUrl?, resume, job }
 * Returns a ScoreResult. The deterministic engine always runs; the LLM refines
 * the semantic subscores. If the model call fails for any reason other than a
 * rejected key, we still return the deterministic score so the user is never
 * left empty-handed.
 */
export async function POST(request: Request) {
  try {
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Invalid request body.", 400);
    }
    const { apiKey, resume, job } = parsed.data;
    const ai = resolveAiConfig(parsed.data);

    if (!apiKey.trim()) {
      return jsonError("Add your API key to continue.", 401);
    }

    const det = computeDeterministic(resume, job);

    let insight = null;
    try {
      insight = await runStructured({
        provider: ai.provider,
        apiKey,
        model: ai.model,
        baseUrl: ai.baseUrl,
        maxTokens: MAX_TOKENS.score,
        // Deterministic scoring: the same resume and job must yield the same number.
        temperature: 0,
        system: SCORE_SYSTEM,
        user: buildScoreUserContent(resumeToText(resume), jdToText(job), det.hints),
        toolName: SCORE_TOOL.name,
        toolDescription: SCORE_TOOL.description,
        schema: ScoreInsightSchema,
      });
    } catch (err) {
      // A bad key is the user's to fix; surface it. Anything else degrades to
      // the deterministic-only score.
      if (err instanceof AiError && err.kind === "auth") throw err;
    }

    const { result } = buildScore(resume, job, insight);
    return Response.json({ score: result, llmRefined: insight !== null });
  } catch (err) {
    return handleRouteError(err);
  }
}
