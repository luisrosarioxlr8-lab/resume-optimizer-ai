import type { z } from "zod";
import type { ProviderId } from "@/config/providers";

/**
 * The single argument shape every provider adapter accepts. The dispatcher in
 * provider.ts fills `provider`, `model`, and `baseUrl` from the request; each
 * adapter uses the subset it needs (the Anthropic adapter ignores `baseUrl`).
 */
export interface RunStructuredArgs<T extends z.ZodType> {
  provider: ProviderId;
  apiKey: string;
  model: string;
  /** Required for OpenAI-compatible transports; ignored by Anthropic. */
  baseUrl?: string;
  maxTokens: number;
  /**
   * Sampling temperature. Lower is more deterministic. Scoring and parsing pass 0
   * so the same resume and job yield a stable result; creative steps omit it and
   * take the provider default.
   */
  temperature?: number;
  system: string;
  /** The user-turn content (resume text, job text, etc.). */
  user: string;
  /** Name of the forced tool; doubles as a hint to the model. */
  toolName: string;
  toolDescription: string;
  schema: T;
}
