import { z } from "zod";
import { AiError } from "./errors";
import type { RunStructuredArgs } from "./types";

/**
 * OpenAI-compatible adapter (fetch-based, dependency-free).
 *
 * Talks the OpenAI Chat Completions shape, which covers OpenAI itself, Google's
 * Gemini compatibility endpoint, and effectively every other hosted or local LLM
 * (Groq, Together, OpenRouter, DeepSeek, Mistral, Ollama). Structured output is
 * obtained by forcing a single function (tool) call whose parameters come from a
 * Zod schema, with a JSON-content fallback for providers that ignore tool_choice.
 *
 * The user's key arrives per request and is used only to build the Authorization
 * header. It is never stored, never logged.
 */

/** Strip JSON Schema bits the chat API does not need. */
function toToolSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete json["$schema"];
  return json;
}

/** Pull JSON out of a model message that may be fenced or prefixed. */
function parseLooseJson(content: string): unknown {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : content).trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  const slice = start >= 0 && end > start ? body.slice(start, end + 1) : body;
  return JSON.parse(slice);
}

export async function runOpenAI<T extends z.ZodType>(
  args: RunStructuredArgs<T>,
): Promise<z.infer<T>> {
  const {
    apiKey,
    model,
    baseUrl,
    maxTokens,
    temperature,
    system,
    user,
    toolName,
    toolDescription,
    schema,
  } = args;

  if (!apiKey || !apiKey.trim()) {
    throw new AiError("Missing API key.", 401, "auth");
  }
  if (!baseUrl || !baseUrl.trim()) {
    throw new AiError(
      "This provider needs a base URL. Add the API endpoint and try again.",
      400,
      "bad_request",
    );
  }

  const url = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const payload = {
    model,
    max_tokens: maxTokens,
    temperature: temperature ?? 0.3,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: toolName,
          description: toolDescription,
          parameters: toToolSchema(schema),
        },
      },
    ],
    tool_choice: { type: "function", function: { name: toolName } },
  };

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AiError(
      "Could not reach the model provider. Check the base URL and your network.",
      502,
      "unknown",
    );
  }

  if (!res.ok) {
    throw mapHttpError(res.status, await safeBody(res));
  }

  let data: OpenAiResponse;
  try {
    data = (await res.json()) as OpenAiResponse;
  } catch {
    throw new AiError("The provider returned a response we could not read.", 502, "model_output");
  }

  const message = data.choices?.[0]?.message;
  const rawArgs = message?.tool_calls?.[0]?.function?.arguments;

  let candidate: unknown;
  try {
    if (rawArgs) {
      candidate = JSON.parse(rawArgs);
    } else if (typeof message?.content === "string" && message.content.trim()) {
      candidate = parseLooseJson(message.content);
    } else {
      throw new Error("no structured content");
    }
  } catch {
    throw new AiError(
      "The model did not return usable structured output. Try again or pick another model.",
      502,
      "model_output",
    );
  }

  const parsed = schema.safeParse(candidate);
  if (!parsed.success) {
    throw new AiError(
      "The model returned output that did not match the expected shape.",
      502,
      "model_output",
    );
  }
  return parsed.data;
}

interface OpenAiResponse {
  choices?: {
    message?: {
      content?: string | null;
      tool_calls?: { function?: { name?: string; arguments?: string } }[];
    };
  }[];
}

async function safeBody(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    return data?.error?.message ?? "";
  } catch {
    return "";
  }
}

function mapHttpError(status: number, providerMsg: string): AiError {
  if (status === 401 || status === 403) {
    return new AiError(
      "Your API key was rejected. Check that it is correct and active for this provider.",
      401,
      "auth",
    );
  }
  if (status === 429) {
    return new AiError(
      "Rate limit reached for your key. Wait a moment and try again.",
      429,
      "rate_limit",
    );
  }
  if (status === 404) {
    return new AiError(
      "That model or endpoint was not found. Check the model id and base URL.",
      404,
      "bad_request",
    );
  }
  if (status >= 500) {
    return new AiError(
      "The model provider is having trouble right now. Try again shortly.",
      502,
      "overloaded",
    );
  }
  // 400-level: a short provider hint helps without leaking anything sensitive.
  const hint = providerMsg ? ` (${providerMsg.slice(0, 140)})` : "";
  return new AiError(`The request to the provider was rejected${hint}.`, status, "bad_request");
}
