import { env } from '../env.js';

/**
 * Thin client for OpenRouter's OpenAI-compatible Chat Completions endpoint.
 *
 * The project deliberately uses OpenRouter as the LLM gateway (model:
 * `anthropic/claude-haiku-4.5`). If you later want to call the Anthropic API
 * directly, this is the only file that needs to change — swap it for
 * `@anthropic-ai/sdk` and update `services/agent.ts` accordingly.
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  messages: ChatMessage[];
  /** Force a JSON object response when the model supports it. */
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
  /** Override the configured model for a single call. */
  model?: string;
  signal?: AbortSignal;
}

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: { content?: string };
    finish_reason?: string;
  }>;
  error?: { message?: string };
}

/**
 * Calls OpenRouter and returns the assistant's text content.
 * Retries once on transient (429 / 5xx) errors.
 */
export async function chat(opts: ChatOptions): Promise<string> {
  const body = {
    model: opts.model ?? env.OPENROUTER_MODEL,
    messages: opts.messages,
    max_tokens: opts.maxTokens ?? 1500,
    temperature: opts.temperature ?? 0.7,
    ...(opts.json ? { response_format: { type: 'json_object' as const } } : {}),
  };

  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
    'Content-Type': 'application/json',
    // OpenRouter attribution headers (used for rankings; harmless if unset upstream).
    'HTTP-Referer': env.OPENROUTER_SITE_URL,
    'X-Title': env.OPENROUTER_SITE_NAME,
  };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = opts.signal ? undefined : new AbortController();
    const timeout = controller
      ? setTimeout(() => controller.abort(), 60_000)
      : undefined;
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: opts.signal ?? controller?.signal,
      });

      if (!res.ok) {
        const errBody = await safeJson(res);
        // Retry only on transient failures.
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          lastErr = new OpenRouterError(
            `OpenRouter ${res.status}`,
            res.status,
            errBody,
          );
          await delay(500 * (attempt + 1));
          continue;
        }
        const msg =
          (errBody as ChatCompletionResponse)?.error?.message ??
          `OpenRouter request failed (${res.status})`;
        throw new OpenRouterError(msg, res.status, errBody);
      }

      const data = (await res.json()) as ChatCompletionResponse;
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new OpenRouterError('OpenRouter returned no content', 502, data);
      }
      return content;
    } catch (err) {
      lastErr = err;
      // AbortError or network error — retry once.
      if (attempt === 0 && !(err instanceof OpenRouterError)) {
        await delay(500);
        continue;
      }
      throw err;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new OpenRouterError('OpenRouter request failed', 500, lastErr);
}

async function safeJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
