import { AiError } from "@/lib/ai/errors";
import {
  coerceProvider,
  resolveProviderModel,
  resolveBaseUrl,
  type ProviderId,
} from "@/config/providers";

/**
 * Tiny HTTP helpers shared by the route handlers. Keeps error shapes consistent
 * ({ error: string }) and maps our typed errors to the right status codes,
 * without leaking stack traces or the user's API key.
 */

export function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

/** Map any thrown error to a safe JSON response. */
export function handleRouteError(err: unknown): Response {
  if (err instanceof AiError) {
    return jsonError(err.message, err.status);
  }
  // ExtractError and similar carry a numeric status and a safe message.
  if (
    err &&
    typeof err === "object" &&
    "status" in err &&
    typeof (err as { status: unknown }).status === "number" &&
    "message" in err
  ) {
    const e = err as { status: number; message: string };
    return jsonError(e.message, e.status);
  }
  return jsonError("Unexpected server error. Please try again.", 500);
}

export interface AiConfig {
  provider: ProviderId;
  model: string;
  baseUrl: string;
}

/**
 * Resolve the provider, effective model, and base URL from a request's raw
 * fields. Unknown providers fall back to the default; an empty model falls back
 * to the provider default; the base URL is fixed for named providers and
 * user-supplied for the "custom" (OpenAI-compatible) option.
 */
export function resolveAiConfig(raw: {
  provider?: unknown;
  model?: unknown;
  baseUrl?: unknown;
}): AiConfig {
  const provider = coerceProvider(raw.provider);
  const model = resolveProviderModel(
    provider,
    typeof raw.model === "string" ? raw.model : undefined,
  );
  const baseUrl = resolveBaseUrl(
    provider,
    typeof raw.baseUrl === "string" ? raw.baseUrl : undefined,
  );
  return { provider, model, baseUrl };
}
