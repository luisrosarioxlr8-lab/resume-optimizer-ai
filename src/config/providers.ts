/**
 * Provider catalog for the bring-your-own-key (BYOK) integration.
 *
 * The app is model-agnostic: a user can paste a key from Anthropic (Claude),
 * OpenAI (ChatGPT), Google (Gemini), or any OpenAI-compatible endpoint (Groq,
 * Together, OpenRouter, DeepSeek, Mistral, a local Ollama, etc.). The key lives
 * in the browser, is sent per request, and is never stored server-side.
 *
 * Claude uses Anthropic's native tool-calling. Every other provider goes through
 * one OpenAI-compatible chat-completions adapter, which is why Google is wired to
 * its OpenAI-compatibility endpoint rather than the Gemini-native REST shape.
 */

export type ProviderId = "anthropic" | "openai" | "google" | "custom";

/** Which adapter a provider talks to. */
export type ProviderTransport = "anthropic" | "openai";

/** One selectable model: the API id plus a human-readable label for the picker. */
export interface ModelOption {
  id: string;
  label: string;
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  /** Short brand name shown in the model picker. */
  short: string;
  transport: ProviderTransport;
  /** Base URL for OpenAI-compatible transports. Ignored by the Anthropic transport. */
  baseUrl?: string;
  /** Selectable models, most capable first. */
  models: ModelOption[];
  /** Sensible default model. */
  defaultModel: string;
  /** Placeholder hinting at the key format. */
  keyPlaceholder: string;
  /** Where to get a key. */
  keyUrl: string;
  /** True when the user must supply their own base URL (the "Other" option). */
  customBaseUrl?: boolean;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    id: "anthropic",
    label: "Claude (Anthropic)",
    short: "Claude",
    transport: "anthropic",
    models: [
      { id: "claude-fable-5", label: "Claude Fable 5 (most capable)" },
      { id: "claude-opus-4-8", label: "Claude Opus 4.8 (most powerful)" },
      { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6 (balanced)" },
      { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5 (fast, low cost)" },
    ],
    defaultModel: "claude-haiku-4-5-20251001",
    keyPlaceholder: "sk-ant-...",
    keyUrl: "https://console.anthropic.com/settings/keys",
  },
  openai: {
    id: "openai",
    label: "ChatGPT (OpenAI)",
    short: "OpenAI",
    transport: "openai",
    baseUrl: "https://api.openai.com/v1",
    models: [
      { id: "gpt-5.5", label: "GPT-5.5 (most capable)" },
      { id: "gpt-5.5-mini", label: "GPT-5.5 mini" },
      { id: "o3", label: "o3 (reasoning)" },
      { id: "o3-mini", label: "o3-mini (reasoning, low cost)" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4o-mini", label: "GPT-4o mini (fast, low cost)" },
    ],
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-...",
    keyUrl: "https://platform.openai.com/api-keys",
  },
  google: {
    id: "google",
    label: "Gemini (Google)",
    short: "Gemini",
    transport: "openai",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: [
      { id: "gemini-3.5-pro", label: "Gemini 3.5 Pro (most capable)" },
      { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
      { id: "gemini-3.1-pro", label: "Gemini 3.1 Pro (reasoning)" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (fast, low cost)" },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
    ],
    defaultModel: "gemini-2.5-flash",
    keyPlaceholder: "AIza...",
    keyUrl: "https://aistudio.google.com/app/apikey",
  },
  custom: {
    id: "custom",
    label: "Other (OpenAI-compatible)",
    short: "Custom",
    transport: "openai",
    customBaseUrl: true,
    // Popular model IDs from OpenAI-compatible providers (Groq, OpenRouter, DeepSeek, Mistral, Ollama).
    // The user may type any model ID their endpoint accepts.
    models: [
      { id: "deepseek-chat", label: "deepseek-chat" },
      { id: "deepseek-reasoner", label: "deepseek-reasoner" },
      { id: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile (Groq)" },
      { id: "mistral-large-latest", label: "mistral-large-latest" },
      { id: "qwen/qwen-2.5-72b-instruct", label: "qwen-2.5-72b-instruct" },
      { id: "meta-llama/llama-3.3-70b-instruct", label: "llama-3.3-70b-instruct (OpenRouter)" },
    ],
    defaultModel: "",
    keyPlaceholder: "your provider key",
    keyUrl: "",
  },
};

export const PROVIDER_ORDER: ProviderId[] = ["anthropic", "openai", "google", "custom"];

export const DEFAULT_PROVIDER: ProviderId = "anthropic";

export function isProviderId(v: unknown): v is ProviderId {
  return v === "anthropic" || v === "openai" || v === "google" || v === "custom";
}

export function coerceProvider(v: unknown): ProviderId {
  return isProviderId(v) ? v : DEFAULT_PROVIDER;
}

/** Resolve the effective model: explicit choice wins, else the provider default. */
export function resolveProviderModel(provider: ProviderId, model: string | undefined): string {
  const m = (model ?? "").trim();
  return m || PROVIDERS[provider].defaultModel;
}

/**
 * Resolve the base URL for OpenAI-transport providers. For "custom" the caller
 * supplies it; for the named providers it is fixed.
 */
export function resolveBaseUrl(provider: ProviderId, customBaseUrl: string | undefined): string {
  const info = PROVIDERS[provider];
  if (info.customBaseUrl) return (customBaseUrl ?? "").trim();
  return info.baseUrl ?? "";
}

/** Conservative per-request token ceilings. Keeps BYOK costs predictable. */
export const MAX_TOKENS = {
  parse: 4096,
  score: 2048,
  optimize: 8192,
  coverLetter: 2048,
} as const;
