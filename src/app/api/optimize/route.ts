import { z } from "zod";
import { runStructured } from "@/lib/ai/provider";
import { MAX_TOKENS } from "@/config/providers";
import { ResumeSchema, resumeToText } from "@/schemas/resume";
import { JobDescriptionSchema, jdToText } from "@/schemas/jobDescription";
import { OptimizationLLMSchema } from "@/schemas/optimization";
import { assembleOptimization } from "@/lib/optimize/apply";
import { OPTIMIZE_SYSTEM, OPTIMIZE_TOOL } from "@/lib/prompts";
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
 * POST /api/optimize
 *
 * Body: { apiKey, provider?, model?, baseUrl?, resume, job }
 * Returns an Optimization. The model returns located rewrites only; server code
 * applies the safe ones to a clone of the resume and leaves needs_confirmation
 * changes for the user to accept.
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

    const user = [
      "ORIGINAL RESUME (JSON):",
      JSON.stringify(resume),
      "",
      "RESUME AS TEXT:",
      resumeToText(resume),
      "",
      "TARGET JOB:",
      jdToText(job),
    ].join("\n");

    const llm = await runStructured({
      provider: ai.provider,
      apiKey,
      model: ai.model,
      baseUrl: ai.baseUrl,
      maxTokens: MAX_TOKENS.optimize,
      system: OPTIMIZE_SYSTEM,
      user,
      toolName: OPTIMIZE_TOOL.name,
      toolDescription: OPTIMIZE_TOOL.description,
      schema: OptimizationLLMSchema,
    });

    const optimization = assembleOptimization(resume, llm);
    return Response.json({ optimization });
  } catch (err) {
    return handleRouteError(err);
  }
}
