import "server-only";

export const MAX_WORKLOAD_DESCRIPTION_CHARS = 4_000;
export const GEMINI_TIMEOUT_MS = 15_000;
export const GEMINI_MAX_OUTPUT_TOKENS = 2_048;
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/**
 * Conservative worst-case USD reservation per extraction request.
 * Sized above worst-case ~8K input + 2,048 output tokens for Flash-tier pricing
 * ($1.50/1M in + $7.50/1M out ~= $0.02736 -> reserved conservatively as $0.03),
 * keeping parallel calls well inside the $3.50/UTC-day internal admission cap.
 */
export const GEMINI_EXTRACTION_RESERVATION_USD = 0.03;

/**
 * Internal server pricing ceiling used strictly to convert Gemini usageMetadata
 * (or conservative fallback estimates) into USD settlements for the $3.50/day cap.
 */
export const GEMINI_EXTRACTION_INPUT_RATE_PER_1M = 1.5;
export const GEMINI_EXTRACTION_OUTPUT_RATE_PER_1M = 7.5;

export interface GeminiServerConfig {
  apiKey: string;
  model: string;
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export function getGeminiServerConfig(): GeminiServerConfig {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: GEMINI_API_KEY must never be accessed in a browser context.",
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured on the server.",
    );
  }

  const model =
    process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  return { apiKey, model };
}

export function isGeminiConfigured(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function computeGeminiUsageCostUsd(params: {
  inputTokens: number;
  outputTokens: number;
}): number {
  const inputUsd =
    (Math.max(0, params.inputTokens) / 1_000_000) *
    GEMINI_EXTRACTION_INPUT_RATE_PER_1M;
  const outputUsd =
    (Math.max(0, params.outputTokens) / 1_000_000) *
    GEMINI_EXTRACTION_OUTPUT_RATE_PER_1M;
  return Number((inputUsd + outputUsd).toFixed(6));
}

export function estimateConservativeFallbackTokens(params: {
  systemInstructionChars: number;
  userDescriptionChars: number;
}): { inputTokens: number; outputTokens: number } {
  const estimatedInputTokens = Math.max(
    1,
    Math.ceil(
      (params.systemInstructionChars + params.userDescriptionChars) / 3,
    ),
  );
  return {
    inputTokens: estimatedInputTokens,
    outputTokens: GEMINI_MAX_OUTPUT_TOKENS,
  };
}
