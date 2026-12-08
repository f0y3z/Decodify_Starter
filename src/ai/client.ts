/**
 * AI client supporting:
 * 1. Google Gemini REST API (`VITE_GEMINI_API_KEY` + `VITE_GEMINI_MODEL`, default `gemini-2.5-flash`)
 * 2. Any OpenAI-compatible `/v1` endpoint (`VITE_AI_BASE_URL`, `VITE_AI_API_KEY`, `VITE_AI_MODEL`)
 *
 * Returns `null` on any failure (missing key, offline, timeout, HTTP error, empty reply)
 * so callers always fall back cleanly to deterministic offline logic.
 */

const DEFAULT_BASE_URL = '/llm/v1';
const DEFAULT_MODEL = 'auto';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const REQUEST_TIMEOUT_MS = 25_000;

export type AiProvider = 'gemini' | 'openai-compatible' | 'offline';

export interface AiConfig {
  provider: AiProvider;
  geminiApiKey: string;
  geminiModel: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AskOptions {
  /** Extra system instructions prepended to the prompt. */
  system?: string;
  temperature?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  timeoutMs?: number;
  jsonMode?: boolean;
}

interface OpenAiCompletion {
  offline?: boolean;
  choices?: Array<{ message?: { content?: string } }>;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

function env(key: string): string | undefined {
  const value: unknown = import.meta.env?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

export function aiConfig(): AiConfig {
  const geminiKeyDirect = env('VITE_GEMINI_API_KEY');
  const aiKey = env('VITE_AI_API_KEY') ?? '';
  const baseUrl = env('VITE_AI_BASE_URL') ?? DEFAULT_BASE_URL;
  const rawModel = env('VITE_AI_MODEL') ?? DEFAULT_MODEL;
  const geminiModel =
    env('VITE_GEMINI_MODEL') ??
    (rawModel !== 'auto' && rawModel.startsWith('gemini') ? rawModel : DEFAULT_GEMINI_MODEL);

  // Detect Gemini API key either via VITE_GEMINI_API_KEY or AIza... key in VITE_AI_API_KEY
  const geminiApiKey =
    geminiKeyDirect ?? (aiKey.startsWith('AIza') ? aiKey : '');

  const isProdDefaultProxy =
    typeof import.meta !== 'undefined' &&
    Boolean(import.meta.env?.PROD) &&
    baseUrl === DEFAULT_BASE_URL &&
    !env('VITE_AI_BASE_URL');

  let provider: AiProvider = 'offline';
  if (geminiApiKey) {
    provider = 'gemini';
  } else if (!isProdDefaultProxy && (env('VITE_AI_BASE_URL') || aiKey || baseUrl === DEFAULT_BASE_URL)) {
    provider = 'openai-compatible';
  }

  return {
    provider,
    geminiApiKey,
    geminiModel,
    baseUrl,
    apiKey: aiKey,
    model: rawModel,
  };
}

async function callGeminiChat(
  cfg: AiConfig,
  messages: ChatMessage[],
  options: ChatOptions,
  signal: AbortSignal,
): Promise<string | null> {
  const systemParts = messages
    .filter((m) => m.role === 'system')
    .map((m) => ({ text: m.content }));

  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cfg.geminiModel,
  )}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.65,
      ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (systemParts.length > 0) {
    body.systemInstruction = { parts: systemParts };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) return null;

  const data = (await response.json()) as GeminiResponse;
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  return text ? text : null;
}

async function callOpenAiCompatibleChat(
  cfg: AiConfig,
  messages: ChatMessage[],
  options: ChatOptions,
  signal: AbortSignal,
): Promise<string | null> {
  const response = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: options.temperature ?? 0.7,
    }),
    signal,
  });

  if (!response.ok) return null;

  const data = (await response.json()) as OpenAiCompletion;
  if (data.offline) return null;
  const text = data.choices?.[0]?.message?.content;
  return typeof text === 'string' && text.trim() !== '' ? text.trim() : null;
}

/**
 * Send a multi-turn chat conversation to Gemini (if `VITE_GEMINI_API_KEY` is set)
 * or the configured OpenAI-compatible gateway.
 * Returns `null` on any failure so callers fall back cleanly to offline evaluation.
 */
export async function askChat(
  messages: ChatMessage[],
  options: ChatOptions = {},
): Promise<string | null> {
  const cfg = aiConfig();
  if (cfg.provider === 'offline') {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? REQUEST_TIMEOUT_MS,
  );

  try {
    if (cfg.provider === 'gemini') {
      return await callGeminiChat(cfg, messages, options, controller.signal);
    }
    return await callOpenAiCompatibleChat(cfg, messages, options, controller.signal);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Ask the gateway for plain text. Returns `null` for every failure (offline,
 * CORS, timeout, bad status, empty reply) so callers can fall back silently.
 */
export async function ask(prompt: string, options: AskOptions = {}): Promise<string | null> {
  const messages: ChatMessage[] = [];
  if (options.system) messages.push({ role: 'system', content: options.system });
  messages.push({ role: 'user', content: prompt });

  return askChat(messages, { temperature: options.temperature });
}

/**
 * Ask for JSON and validate it before returning. A bad or unexpected shape
 * yields `null`, never a crash and never an unvalidated object.
 */
export async function askJson<T>(
  prompt: string,
  guard: (value: unknown) => value is T,
  options: AskOptions = {},
): Promise<T | null> {
  const system = [options.system, 'Reply with valid JSON only. No markdown fences, no commentary.']
    .filter(Boolean)
    .join('\n');

  const text = await ask(prompt, { ...options, system });
  if (!text) return null;

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const value: unknown = JSON.parse(cleaned);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
}

/** Dialogue helper: turn a plain-text reply into short, non-empty lines. */
export async function askLines(prompt: string, options: AskOptions = {}): Promise<string[] | null> {
  const text = await ask(prompt, options);
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, '').trim())
    .filter(Boolean);

  return lines.length > 0 ? lines : null;
}
