import type { z } from "zod";
import { PROVIDERS } from "@/config/providers";
import type { RunStructuredArgs } from "./types";
import { runAnthropic } from "./anthropic";
import { runOpenAI } from "./openai";

/**
 * Provider dispatcher. The one entry point the API routes call. It picks the
 * right adapter from the provider's transport (Anthropic-native tool calls, or
 * the OpenAI-compatible chat-completions shape used by everyone else) and hands
 * off the shared argument bundle unchanged.
 */
export async function runStructured<T extends z.ZodType>(
  args: RunStructuredArgs<T>,
): Promise<z.infer<T>> {
  const transport = PROVIDERS[args.provider].transport;
  if (transport === "anthropic") return runAnthropic(args);
  return runOpenAI(args);
}

export type { RunStructuredArgs } from "./types";
export { AiError } from "./errors";
