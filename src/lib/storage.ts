import { openDB, type IDBPDatabase } from "idb";
import type { Resume } from "@/schemas/resume";
import type { JobDescription } from "@/schemas/jobDescription";
import type { ScoreResult } from "@/schemas/scoring";
import {
  PROVIDERS,
  DEFAULT_PROVIDER,
  isProviderId,
  type ProviderId,
} from "@/config/providers";

/**
 * Client-only persistence. Two stores:
 *   1. localStorage for AI settings: the chosen provider, a per-provider API key,
 *      a per-provider model, and the custom base URL. Keys never leave the
 *      browser except as a per-request field to our own route, which forwards it
 *      to the provider and forgets it.
 *   2. IndexedDB for analysis history, so a user can revisit past runs without
 *      any account or server database.
 */

const PROVIDER_STORAGE = "roai.provider";
const KEYS_STORAGE = "roai.keys"; // { [provider]: apiKey }
const MODELS_STORAGE = "roai.models"; // { [provider]: model }
const BASEURL_STORAGE = "roai.baseUrl"; // custom provider endpoint
const LEGACY_KEY_STORAGE = "roai.apiKey"; // pre-multiprovider single Claude key

function readMap(name: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(name);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeMap(name: string, map: Record<string, string>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(name, JSON.stringify(map));
}

/* ------------------------------------------------------------- provider */

export function getProvider(): ProviderId {
  if (typeof window === "undefined") return DEFAULT_PROVIDER;
  const v = localStorage.getItem(PROVIDER_STORAGE);
  return isProviderId(v) ? v : DEFAULT_PROVIDER;
}

export function setProvider(provider: ProviderId): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROVIDER_STORAGE, provider);
}

/* ------------------------------------------------------------- api keys */

export function getApiKey(provider: ProviderId = getProvider()): string {
  const keys = readMap(KEYS_STORAGE);
  if (keys[provider]) return keys[provider];
  // One-time migration: an old single Claude key lands under Anthropic.
  if (provider === "anthropic" && typeof window !== "undefined") {
    const legacy = localStorage.getItem(LEGACY_KEY_STORAGE);
    if (legacy) return legacy;
  }
  return "";
}

export function setApiKey(key: string, provider: ProviderId = getProvider()): void {
  const keys = readMap(KEYS_STORAGE);
  if (key) keys[provider] = key;
  else delete keys[provider];
  writeMap(KEYS_STORAGE, keys);
}

/* -------------------------------------------------------------- models */

export function getModel(provider: ProviderId = getProvider()): string {
  const models = readMap(MODELS_STORAGE);
  return models[provider] ?? PROVIDERS[provider].defaultModel;
}

export function setModel(model: string, provider: ProviderId = getProvider()): void {
  const models = readMap(MODELS_STORAGE);
  models[provider] = model;
  writeMap(MODELS_STORAGE, models);
}

/* ------------------------------------------------------------ base url */

export function getBaseUrl(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(BASEURL_STORAGE) ?? "";
}

export function setBaseUrl(url: string): void {
  if (typeof window === "undefined") return;
  if (url) localStorage.setItem(BASEURL_STORAGE, url);
  else localStorage.removeItem(BASEURL_STORAGE);
}

/* ------------------------------------------------------------ bundle */

export interface AiSettings {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

/** Everything a request needs, for the current provider. */
export function getAiSettings(): AiSettings {
  const provider = getProvider();
  return {
    provider,
    apiKey: getApiKey(provider),
    model: getModel(provider),
    baseUrl: getBaseUrl(),
  };
}

/* ----------------------------------------------------------- history (idb) */

export interface HistoryEntry {
  id: string;
  createdAt: number;
  jobTitle: string;
  company: string;
  overall: number;
  label: string;
  resume: Resume;
  job: JobDescription;
  score: ScoreResult;
}

const DB_NAME = "resume-optimizer-ai";
const STORE = "analyses";
let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) {
          const store = database.createObjectStore(STORE, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
      },
    });
  }
  return dbPromise;
}

export async function saveAnalysis(entry: HistoryEntry): Promise<void> {
  const database = await db();
  await database.put(STORE, entry);
}

export async function listAnalyses(): Promise<HistoryEntry[]> {
  const database = await db();
  const all = (await database.getAll(STORE)) as HistoryEntry[];
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getAnalysis(id: string): Promise<HistoryEntry | undefined> {
  const database = await db();
  return (await database.get(STORE, id)) as HistoryEntry | undefined;
}

export async function deleteAnalysis(id: string): Promise<void> {
  const database = await db();
  await database.delete(STORE, id);
}

export function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
