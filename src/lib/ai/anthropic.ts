import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { AiError } from "./errors";
import type { RunStructuredArgs } from "./types";

/**
 * BYOK Anthropic (Claude) adapter.
 *
 * The user's API key arrives on each request and builds a fresh client. It is
 * never stored, never logged, never reused across requests. Structured output is
 * obtained by forcing a single tool call whose input_schema comes from a Zod
 * schema, then validating the model's tool input back through that same schema.
 *
 * AiError is re-exported here for modules that imported it from this path before
 * the multi-provider split; the canonical definition lives in ./errors.
 */

export { AiError } from "./errors";

/** Strip JSON Schema bits Anthropic does not need, keeping the tool schema lean. */
function toToolSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete json["$schema"];
  return json;
}

/**
 * Run one Anthropic message forced to call a single tool, then validate and
 * return the tool input parsed through the Zod schema.
 */
export async function runAnthropic<T extends z.ZodType>(
  args: RunStructuredArgs<T>,
): Promise<z.infer<T>> {
  const { apiKey, model, maxTokens, temperature, system, user, toolName, toolDescription, schema } =
    args;

  if (!apiKey || !apiKey.trim()) {
    throw new AiError("Missing API key.", 401, "auth");
  }

  const client = new Anthropic({ apiKey });

  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model,
      max_tokens: maxTokens,
      ...(temperature !== undefined ? { temperature } : {}),
      system,
      messages: [{ role: "user", content: user }],
      tools: [
        {
          name: toolName,
          description: toolDescription,
          input_schema: toToolSchema(schema) as Anthropic.Tool.InputSchema,
        },
      ],
      tool_choice: { type: "tool", name: toolName },
    });
  } catch (err) {
    throw mapAnthropicError(err);
  }

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
  );

  if (!toolUse) {
    throw new AiError("The model did not return structured output. Try again.", 502, "model_output");
  }

  const parsed = schema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new AiError(
      "The model returned output that did not match the expected shape.",
      502,
      "model_output",
    );
  }

  return parsed.data;
}

/** Translate SDK/HTTP errors into a typed AiError with a user-safe message. */
function mapAnthropicError(err: unknown): AiError {
  if (err instanceof Anthropic.APIError) {
    const status = err.status ?? 500;
    if (status === 401) {
      return new AiError(
        "Your Claude API key was rejected. Check that it is correct and active.",
        401,
        "auth",
      );
    }
    if (status === 429) {
      return new AiError(
        "Claude rate limit reached for your key. Wait a moment and try again.",
        429,
        "rate_limit",
      );
    }
    if (status === 529) {
      return new AiError("Claude is temporarily overloaded. Try again shortly.", 529, "overloaded");
    }
    if (status >= 400 && status < 500) {
      return new AiError(
        "The request to Claude was invalid. This is likely a bug, please report it.",
        status,
        "bad_request",
      );
    }
  }
  return new AiError("Something went wrong talking to Claude. Try again.", 500, "unknown");
}
