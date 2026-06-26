/**
 * Shared error type for every AI provider adapter. Lives in its own module so
 * the dispatcher and the per-provider adapters can all import it without circular
 * dependencies. Carries a user-safe message, an HTTP status, and a coarse kind
 * the routes use to decide whether to surface or swallow the failure.
 */

export type AiErrorKind =
  | "auth"
  | "rate_limit"
  | "overloaded"
  | "bad_request"
  | "model_output"
  | "unknown";

export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly kind: AiErrorKind,
  ) {
    super(message);
    this.name = "AiError";
  }
}
