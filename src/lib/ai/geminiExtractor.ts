import "server-only";

import { z } from "zod";
import { getModelById, getPricingForModel, MODEL_CATALOG } from "@/lib/catalog";
import { ProviderIdSchema, TaskTypeSchema } from "@/lib/catalog/validation";
import {
  releaseAiBudget,
  reserveAiBudget,
  settleAiBudget,
} from "@/lib/db/budget";
import { QualityBandSchema } from "@/lib/db/validation";
import { isSupabaseServerConfigured } from "@/lib/supabase/env";
import {
  computeGeminiUsageCostUsd,
  estimateConservativeFallbackTokens,
  GEMINI_EXTRACTION_RESERVATION_USD,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_TIMEOUT_MS,
  getGeminiServerConfig,
  GeminiConfigError,
  MAX_WORKLOAD_DESCRIPTION_CHARS,
} from "@/lib/ai/geminiConfig";
import {
  buildExtractionSystemInstruction,
  GEMINI_EXTRACTION_RESPONSE_SCHEMA,
} from "@/lib/ai/extractionPrompt";
import {
  createDefaultWorkloadItem,
  MAX_MONTHLY_REQUESTS,
  MAX_TOKENS_PER_REQUEST,
  MAX_WORKLOAD_ROWS,
  WorkloadPortfolioSchema,
} from "@/lib/workload/validation";
import type {
  ExtractedWorkloadDraft,
  ExtractedWorkloadField,
  FieldProvenance,
  WorkloadParseErrorResponse,
  WorkloadParseSuccessResponse,
  WorkloadProvenanceMap,
} from "@/lib/types/ai";
import type { BudgetSettlementResult } from "@/lib/types/database";
import type { ProviderId } from "@/lib/types/catalog";
import type { WorkloadItem } from "@/lib/types/workload";

const GeminiFieldSourceSchema = z.enum(["explicit", "inferred", "missing"]);

const FieldSourcesObjectSchema = z
  .object({
    name: GeminiFieldSourceSchema,
    provider: GeminiFieldSourceSchema,
    modelId: GeminiFieldSourceSchema,
    monthlyRequests: GeminiFieldSourceSchema,
    avgInputTokensPerRequest: GeminiFieldSourceSchema,
    avgOutputTokensPerRequest: GeminiFieldSourceSchema,
    taskType: GeminiFieldSourceSchema,
    requiredQualityBand: GeminiFieldSourceSchema,
    repeatedPrefixPercent: GeminiFieldSourceSchema,
    batchEligiblePercent: GeminiFieldSourceSchema,
  })
  .strict();

const RawGeminiWorkloadRowSchema = z
  .object({
    name: z.string().trim().min(1).max(80).nullable(),
    provider: ProviderIdSchema.nullable(),
    modelId: z.string().trim().min(1).max(120).nullable(),
    monthlyRequests: z
      .number()
      .int()
      .min(1)
      .max(MAX_MONTHLY_REQUESTS)
      .nullable(),
    avgInputTokensPerRequest: z
      .number()
      .int()
      .min(1)
      .max(MAX_TOKENS_PER_REQUEST)
      .nullable(),
    avgOutputTokensPerRequest: z
      .number()
      .int()
      .min(1)
      .max(MAX_TOKENS_PER_REQUEST)
      .nullable(),
    taskType: TaskTypeSchema.nullable(),
    requiredQualityBand: QualityBandSchema.nullable(),
    repeatedPrefixPercent: z.number().finite().min(0).max(100).nullable(),
    batchEligiblePercent: z.number().finite().min(0).max(100).nullable(),
    fieldSources: FieldSourcesObjectSchema,
    notes: z.array(z.string().trim().min(1).max(240)).max(6).default([]),
  })
  .strict();

export const RawGeminiExtractionSchema = z
  .object({
    workloads: z.array(RawGeminiWorkloadRowSchema).min(1).max(MAX_WORKLOAD_ROWS),
    warnings: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  })
  .strict();

export type RawGeminiExtraction = z.infer<typeof RawGeminiExtractionSchema>;

export interface ExtractWorkloadsOutcome {
  status: number;
  body: WorkloadParseSuccessResponse | WorkloadParseErrorResponse;
}

function makeErrorOutcome(
  status: number,
  code: WorkloadParseErrorResponse["code"],
  error: string,
  retryable: boolean,
): ExtractWorkloadsOutcome {
  return {
    status,
    body: {
      ok: false,
      code,
      error,
      retryable,
    },
  };
}

function findVerifiedDefaultModelForProvider(provider: ProviderId): string | null {
  const candidates = MODEL_CATALOG.filter((model) => {
    if (model.provider !== provider) return false;
    const pricing = getPricingForModel(model.id);
    return (
      model.verification.standardPricing === "verified" &&
      pricing?.standardVerificationState === "verified" &&
      pricing.standardRate.inputPer1M !== null &&
      pricing.standardRate.outputPer1M !== null
    );
  });

  const activeFirst = candidates.find((model) => model.lifecycle === "active");
  return (activeFirst ?? candidates[0])?.id ?? null;
}

function resolveFieldProvenance(
  wasProvided: boolean,
  rawSource: z.infer<typeof GeminiFieldSourceSchema>,
): FieldProvenance {
  if (!wasProvided) {
    return "defaulted";
  }
  return rawSource === "explicit" ? "explicit" : "inferred";
}

function resolveCatalogModel(
  rawModelId: string,
  rawProvider: ProviderId | null,
) {
  const byId = getModelById(rawModelId);
  if (byId) return byId;

  const trimmed = rawModelId.trim();
  const byApiId = MODEL_CATALOG.find(
    (model) =>
      model.apiModelId === trimmed &&
      (rawProvider === null || model.provider === rawProvider),
  );
  if (byApiId) return byApiId;

  if (rawProvider !== null) {
    return MODEL_CATALOG.find(
      (model) =>
        model.provider === rawProvider &&
        (model.apiAliases.includes(trimmed) ||
          model.displayName.toLowerCase() === trimmed.toLowerCase()),
    );
  }

  return undefined;
}

function normalizeExtractedDrafts(
  raw: RawGeminiExtraction,
): { drafts?: ExtractedWorkloadDraft[]; error?: string } {
  const drafts: ExtractedWorkloadDraft[] = [];

  for (let i = 0; i < raw.workloads.length; i++) {
    const row = raw.workloads[i];
    const defaults = createDefaultWorkloadItem(i + 1, `ai-workload-${i + 1}`);
    const rowNotes = [...row.notes];

    let resolvedProvider: ProviderId = defaults.provider;
    let resolvedModelId: string = defaults.modelId;
    let providerProvided = false;
    let modelProvided = false;

    if (row.modelId !== null) {
      const catalogModel = resolveCatalogModel(row.modelId, row.provider);
      if (!catalogModel) {
        return {
          error: `Extracted model "${row.modelId}" is not in ModelMint's verified catalog.`,
        };
      }
      const pricing = getPricingForModel(catalogModel.id);
      if (
        catalogModel.verification.standardPricing !== "verified" ||
        !pricing ||
        pricing.standardVerificationState !== "verified" ||
        pricing.standardRate.inputPer1M === null ||
        pricing.standardRate.outputPer1M === null
      ) {
        return {
          error: `Extracted model "${catalogModel.displayName}" does not have verified standard pricing.`,
        };
      }
      if (row.provider !== null && row.provider !== catalogModel.provider) {
        return {
          error: `Extracted model "${catalogModel.displayName}" does not belong to provider "${row.provider}".`,
        };
      }

      resolvedModelId = catalogModel.id;
      resolvedProvider = catalogModel.provider;
      modelProvided = true;
      providerProvided = row.provider !== null;
    } else if (row.provider !== null) {
      const providerDefaultModel = findVerifiedDefaultModelForProvider(
        row.provider,
      );
      if (!providerDefaultModel) {
        return {
          error: `Provider "${row.provider}" has no verified selectable model in the catalog.`,
        };
      }
      resolvedProvider = row.provider;
      resolvedModelId = providerDefaultModel;
      providerProvided = true;
      modelProvided = false;
      rowNotes.push(
        `Model ID was not specified; pre-selected ${providerDefaultModel} as an editable starter for ${row.provider}.`,
      );
    }

    const workload: WorkloadItem = {
      id: defaults.id,
      name: row.name ?? defaults.name,
      provider: resolvedProvider,
      modelId: resolvedModelId,
      monthlyRequests: row.monthlyRequests ?? defaults.monthlyRequests,
      avgInputTokensPerRequest:
        row.avgInputTokensPerRequest ?? defaults.avgInputTokensPerRequest,
      avgOutputTokensPerRequest:
        row.avgOutputTokensPerRequest ?? defaults.avgOutputTokensPerRequest,
      taskType: row.taskType ?? defaults.taskType,
      requiredQualityBand:
        row.requiredQualityBand ?? defaults.requiredQualityBand,
      repeatedPrefixPercent:
        row.repeatedPrefixPercent ?? defaults.repeatedPrefixPercent,
      batchEligiblePercent:
        row.batchEligiblePercent ?? defaults.batchEligiblePercent,
    };

    const provenance: WorkloadProvenanceMap = {
      name: resolveFieldProvenance(row.name !== null, row.fieldSources.name),
      provider:
        row.modelId !== null && row.provider === null
          ? "inferred"
          : resolveFieldProvenance(providerProvided, row.fieldSources.provider),
      modelId: resolveFieldProvenance(modelProvided, row.fieldSources.modelId),
      monthlyRequests: resolveFieldProvenance(
        row.monthlyRequests !== null,
        row.fieldSources.monthlyRequests,
      ),
      avgInputTokensPerRequest: resolveFieldProvenance(
        row.avgInputTokensPerRequest !== null,
        row.fieldSources.avgInputTokensPerRequest,
      ),
      avgOutputTokensPerRequest: resolveFieldProvenance(
        row.avgOutputTokensPerRequest !== null,
        row.fieldSources.avgOutputTokensPerRequest,
      ),
      taskType: resolveFieldProvenance(
        row.taskType !== null,
        row.fieldSources.taskType,
      ),
      requiredQualityBand: resolveFieldProvenance(
        row.requiredQualityBand !== null,
        row.fieldSources.requiredQualityBand,
      ),
      repeatedPrefixPercent: resolveFieldProvenance(
        row.repeatedPrefixPercent !== null,
        row.fieldSources.repeatedPrefixPercent,
      ),
      batchEligiblePercent: resolveFieldProvenance(
        row.batchEligiblePercent !== null,
        row.fieldSources.batchEligiblePercent,
      ),
    };

    const defaultedFields = (
      Object.keys(provenance) as ExtractedWorkloadField[]
    ).filter((key) => provenance[key] === "defaulted");

    if (defaultedFields.length > 0 && rowNotes.length === 0) {
      rowNotes.push(
        `Applied editable defaults for omitted fields: ${defaultedFields.join(", ")}.`,
      );
    }

    drafts.push({
      workload,
      provenance,
      notes: rowNotes,
    });
  }

  const portfolioCheck = WorkloadPortfolioSchema.safeParse(
    drafts.map((d) => d.workload),
  );
  if (!portfolioCheck.success) {
    return {
      error:
        portfolioCheck.error.issues[0]?.message ??
        "Normalized workload output failed schema validation.",
    };
  }

  return { drafts };
}

function extractGeminiJsonText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const candidates = (
    payload as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    }
  ).candidates;
  const parts = candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const rawText = parts
    .filter(
      (part): part is { text: string; thought?: boolean } =>
        Boolean(part) &&
        typeof part.text === "string" &&
        part.thought !== true,
    )
    .map((part) => part.text)
    .join("");
  if (!rawText) return null;
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function extractUsageTokens(
  payload: unknown,
  systemInstructionChars: number,
  userDescriptionChars: number,
): {
  inputTokens: number;
  outputTokens: number;
  usageMetadataAvailable: boolean;
} {
  const usage =
    payload && typeof payload === "object"
      ? (
          payload as {
            usageMetadata?: {
              promptTokenCount?: unknown;
              candidatesTokenCount?: unknown;
              totalTokenCount?: unknown;
            };
          }
        ).usageMetadata
      : undefined;

  const promptTokens =
    typeof usage?.promptTokenCount === "number" &&
    Number.isFinite(usage.promptTokenCount) &&
    usage.promptTokenCount >= 0
      ? Math.round(usage.promptTokenCount)
      : null;

  const candidateTokens =
    typeof usage?.candidatesTokenCount === "number" &&
    Number.isFinite(usage.candidatesTokenCount) &&
    usage.candidatesTokenCount >= 0
      ? Math.round(usage.candidatesTokenCount)
      : null;

  if (promptTokens !== null && candidateTokens !== null) {
    return {
      inputTokens: promptTokens,
      outputTokens: candidateTokens,
      usageMetadataAvailable: true,
    };
  }

  const fallback = estimateConservativeFallbackTokens({
    systemInstructionChars,
    userDescriptionChars,
  });

  return {
    inputTokens: promptTokens ?? fallback.inputTokens,
    outputTokens: candidateTokens ?? fallback.outputTokens,
    usageMetadataAvailable: false,
  };
}

function isAbortOrTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = (error as { name?: string }).name;
  return name === "TimeoutError" || name === "AbortError";
}

async function safeReleaseBudget(requestId: string): Promise<void> {
  try {
    await releaseAiBudget({ requestId });
  } catch {
    // Release errors must never leak credentials or crash the response path;
    // the 60-second reservation TTL expires safely via expire_ai_reservations.
  }
}

async function settleGeminiUsage(params: {
  requestId: string;
  inputTokens: number;
  outputTokens: number;
  actualAmountUsd: number;
}): Promise<ExtractWorkloadsOutcome | null> {
  let settlement: BudgetSettlementResult;
  try {
    settlement = await settleAiBudget({
      requestId: params.requestId,
      actualAmountUsd: params.actualAmountUsd,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
    });
  } catch {
    return makeErrorOutcome(
      503,
      "BUDGET_UNAVAILABLE",
      "Gemini extraction completed, but AI usage accounting could not settle this request. Please retry or use manual entry.",
      true,
    );
  }

  if (settlement.settled) {
    return null;
  }

  if (settlement.code === "SETTLEMENT_CAP_EXCEEDED") {
    return makeErrorOutcome(
      503,
      "BUDGET_UNAVAILABLE",
      "Gemini extraction completed, but usage accounting exceeded the daily AI safety cap. Manual entry remains available.",
      false,
    );
  }

  return makeErrorOutcome(
    503,
    "BUDGET_UNAVAILABLE",
    "Gemini extraction completed, but AI usage accounting could not settle this request. Please retry or use manual entry.",
    true,
  );
}

export async function extractWorkloadsFromDescription(
  rawDescription: string,
): Promise<ExtractWorkloadsOutcome> {
  const description = rawDescription.trim();
  if (!description) {
    return makeErrorOutcome(
      400,
      "INVALID_REQUEST",
      "Please enter a workload description before running AI extraction.",
      false,
    );
  }

  if (description.length > MAX_WORKLOAD_DESCRIPTION_CHARS) {
    return makeErrorOutcome(
      400,
      "INPUT_TOO_LONG",
      `Workload description must be ${MAX_WORKLOAD_DESCRIPTION_CHARS.toLocaleString()} characters or fewer.`,
      false,
    );
  }

  let config: { apiKey: string; model: string };
  try {
    config = getGeminiServerConfig();
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return makeErrorOutcome(
        503,
        "API_KEY_MISSING",
        "AI workload extraction is unavailable because the server Gemini API key is not configured. Continue with manual entry below.",
        false,
      );
    }
    throw error;
  }

  if (!isSupabaseServerConfigured()) {
    return makeErrorOutcome(
      503,
      "BUDGET_UNAVAILABLE",
      "AI budget enforcement database is not configured on the server. AI extraction is disabled fail-closed; please use manual entry below.",
      false,
    );
  }

  const requestId = crypto.randomUUID();
  let reservation;
  try {
    reservation = await reserveAiBudget({
      requestId,
      reservedAmountUsd: GEMINI_EXTRACTION_RESERVATION_USD,
      ttlSeconds: 60,
      provider: "google",
      model: config.model,
    });
  } catch {
    return makeErrorOutcome(
      503,
      "BUDGET_UNAVAILABLE",
      "AI daily budget enforcement could not verify available quota. Failing closed — please use manual workload entry below.",
      true,
    );
  }

  if (!reservation.approved) {
    if (reservation.code === "DAILY_CAP_EXCEEDED") {
      return makeErrorOutcome(
        429,
        "BUDGET_EXHAUSTED",
        "ModelMint's shared daily AI extraction budget ($3.50/UTC day) has been reached. Please use manual workload entry below or try again tomorrow (UTC).",
        false,
      );
    }
    return makeErrorOutcome(
      503,
      "BUDGET_UNAVAILABLE",
      "AI extraction budget reservation was not approved. Please use manual workload entry below.",
      true,
    );
  }

  const systemInstruction = buildExtractionSystemInstruction();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: description }],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
          responseSchema: GEMINI_EXTRACTION_RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
  } catch (error) {
    await safeReleaseBudget(requestId);

    if (isAbortOrTimeoutError(error)) {
      return makeErrorOutcome(
        504,
        "GEMINI_TIMEOUT",
        "Gemini extraction timed out after 15 seconds. You can retry or enter your workloads manually.",
        true,
      );
    }

    return makeErrorOutcome(
      502,
      "GEMINI_UPSTREAM_ERROR",
      "Could not reach Gemini extraction service. You can retry or enter your workloads manually.",
      true,
    );
  }

  if (!response.ok) {
    await safeReleaseBudget(requestId);
    return makeErrorOutcome(
      502,
      "GEMINI_UPSTREAM_ERROR",
      `Gemini returned HTTP ${response.status}. You can retry or use manual workload entry.`,
      response.status === 429 || response.status >= 500,
    );
  }

  let rawGeminiPayload: unknown;
  try {
    rawGeminiPayload = await response.json();
  } catch {
    const fallbackTokens = estimateConservativeFallbackTokens({
      systemInstructionChars: systemInstruction.length,
      userDescriptionChars: description.length,
    });
    const actualAmountUsd = computeGeminiUsageCostUsd(fallbackTokens);
    const settlementFailure = await settleGeminiUsage({
      requestId,
      actualAmountUsd,
      inputTokens: fallbackTokens.inputTokens,
      outputTokens: fallbackTokens.outputTokens,
    });
    if (settlementFailure) {
      return settlementFailure;
    }

    return makeErrorOutcome(
      502,
      "EXTRACTION_INVALID",
      "Gemini returned an unreadable response body. Please try rephrasing or use manual entry.",
      true,
    );
  }

  const tokens = extractUsageTokens(
    rawGeminiPayload,
    systemInstruction.length,
    description.length,
  );
  const actualAmountUsd = computeGeminiUsageCostUsd({
    inputTokens: tokens.inputTokens,
    outputTokens: tokens.outputTokens,
  });

  const settlementFailure = await settleGeminiUsage({
    requestId,
    actualAmountUsd,
    inputTokens: tokens.inputTokens,
    outputTokens: tokens.outputTokens,
  });
  if (settlementFailure) {
    return settlementFailure;
  }

  const textOutput = extractGeminiJsonText(rawGeminiPayload);
  if (!textOutput) {
    return makeErrorOutcome(
      422,
      "EXTRACTION_INVALID",
      "Gemini did not return structured workload text. Please clarify your workload description or use manual entry.",
      true,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(textOutput);
  } catch {
    return makeErrorOutcome(
      422,
      "EXTRACTION_INVALID",
      "Gemini returned malformed JSON that could not be safely parsed. Please try again or use manual entry.",
      true,
    );
  }

  const validated = RawGeminiExtractionSchema.safeParse(parsedJson);
  if (!validated.success) {
    const issueMessage =
      validated.error.issues[0]?.message ??
      "Structured output did not match ModelMint's workload schema.";
    return makeErrorOutcome(
      422,
      "EXTRACTION_INVALID",
      `Extracted workload data was rejected by strict schema checks (${issueMessage}). Please clarify or edit manually.`,
      true,
    );
  }

  const normalized = normalizeExtractedDrafts(validated.data);
  if (!normalized.drafts) {
    return makeErrorOutcome(
      422,
      "EXTRACTION_INVALID",
      normalized.error ??
        "Extracted workload referenced invalid or unverified catalog values.",
      true,
    );
  }

  const warnings = [...validated.data.warnings];
  if (!tokens.usageMetadataAvailable) {
    warnings.push(
      "Usage metadata was omitted by the model response; conservative fallback token accounting was recorded.",
    );
  }

  return {
    status: 200,
    body: {
      ok: true,
      modelUsed: config.model,
      drafts: normalized.drafts,
      warnings,
      usageMetadataAvailable: tokens.usageMetadataAvailable,
    },
  };
}
