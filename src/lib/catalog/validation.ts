import { z } from "zod";
import { QualityBandSchema } from "@/lib/db/validation";
import type {
  ModelCatalogEntry,
  ModelTierPlacement,
  PricingRecord,
  ProviderId,
  ProviderMetadata,
} from "@/lib/types/catalog";

const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.");

const NonNegativeNullableNumberSchema = z
  .number()
  .finite()
  .nonnegative()
  .nullable();

export const ProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

export const HostingPlatformSchema = z.enum([
  "openai-native",
  "anthropic-native",
  "google-gemini-api",
  "mistral-la-plateforme",
  "deepseek-api",
  "together-serverless",
]);

export const CatalogGroupingSchema = z.enum([
  "flagship",
  "mid-tier",
  "economical",
]);

export const LifecycleStatusSchema = z.enum([
  "active",
  "preview",
  "deprecated",
  "retired",
]);

export const VerificationStateSchema = z.enum([
  "verified",
  "unverified",
  "unavailable",
]);

export const CapabilitySupportSchema = z.enum([
  "supported",
  "unsupported",
  "unknown",
]);

export const TaskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
]);

export const SourceCitationSchema = z
  .object({
    label: z.string().trim().min(1),
    url: z.string().url(),
    checkedAt: IsoDateSchema,
    note: z.string().trim().min(1).optional(),
  })
  .strict();

export const VerificationMatrixSchema = z
  .object({
    identity: VerificationStateSchema,
    standardPricing: VerificationStateSchema,
    conditionalPricing: VerificationStateSchema,
    cachePricing: VerificationStateSchema,
    batchPricing: VerificationStateSchema,
    capabilities: VerificationStateSchema,
    contextWindow: VerificationStateSchema,
    benchmarkEvidence: VerificationStateSchema,
  })
  .strict();

export const CapabilityMatrixSchema = z
  .object({
    chat: CapabilitySupportSchema,
    reasoning: CapabilitySupportSchema,
    coding: CapabilitySupportSchema,
    classificationExtraction: CapabilitySupportSchema,
    summarization: CapabilitySupportSchema,
    ragQa: CapabilitySupportSchema,
    agenticToolUse: CapabilitySupportSchema,
  })
  .strict();

export const TokenRateSetSchema = z
  .object({
    inputPer1M: NonNegativeNullableNumberSchema,
    outputPer1M: NonNegativeNullableNumberSchema,
  })
  .strict();

export const ContextTierRateSchema = z
  .object({
    id: z.string().trim().min(1),
    label: z.string().trim().min(1),
    minPromptTokens: z.number().int().nonnegative(),
    maxPromptTokens: z.number().int().positive().nullable(),
    inputPer1M: NonNegativeNullableNumberSchema,
    outputPer1M: NonNegativeNullableNumberSchema,
    cachedInputPer1M: NonNegativeNullableNumberSchema,
    cacheWrite30mPer1M: NonNegativeNullableNumberSchema.optional(),
    cacheWrite12hPer1M: NonNegativeNullableNumberSchema.optional(),
    cacheWrite5mPer1M: NonNegativeNullableNumberSchema.optional(),
    cacheWrite1hPer1M: NonNegativeNullableNumberSchema.optional(),
    batchInputPer1M: NonNegativeNullableNumberSchema.optional(),
    batchOutputPer1M: NonNegativeNullableNumberSchema.optional(),
    state: VerificationStateSchema,
  })
  .strict()
  .superRefine((tier, ctx) => {
    if (
      tier.maxPromptTokens !== null &&
      tier.maxPromptTokens < tier.minPromptTokens
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "maxPromptTokens must be >= minPromptTokens.",
      });
    }
    if (
      tier.state !== "verified" &&
      (tier.inputPer1M !== null || tier.outputPer1M !== null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unverified context tier prices must remain null.",
      });
    }
  });

export const TimeWindowRateSchema = z
  .object({
    id: z.string().trim().min(1),
    label: z.enum(["peak", "off_peak"]),
    scheduleNote: z.string().trim().min(1),
    weekdaysOnly: z.boolean(),
    discountFraction: z.number().min(0).max(1).nullable(),
    inputPer1M: NonNegativeNullableNumberSchema,
    outputPer1M: NonNegativeNullableNumberSchema,
    cachedInputPer1M: NonNegativeNullableNumberSchema,
    state: VerificationStateSchema,
  })
  .strict();

export const EffectiveScheduleSchema = z
  .object({
    id: z.string().trim().min(1),
    label: z.string().trim().min(1),
    validFrom: IsoDateSchema.nullable(),
    validUntil: IsoDateSchema.nullable(),
    inputPer1M: NonNegativeNullableNumberSchema,
    outputPer1M: NonNegativeNullableNumberSchema,
    state: VerificationStateSchema,
  })
  .strict();

export const RegionalModifierApplicabilitySchema = z
  .object({
    standard: z.boolean(),
    cache: z.boolean(),
    batch: z.boolean(),
  })
  .strict()
  .superRefine((appliesTo, ctx) => {
    if (!appliesTo.standard && !appliesTo.cache && !appliesTo.batch) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Regional modifier must apply to at least one pricing component.",
      });
    }
  });

export const RegionalModifierSchema = z
  .object({
    id: z.string().trim().min(1),
    region: z.string().trim().min(1),
    multiplier: z.number().finite().positive(),
    surchargePercent: z.number().finite().nonnegative().nullable(),
    appliesTo: RegionalModifierApplicabilitySchema,
    note: z.string().trim().min(1),
    state: VerificationStateSchema,
  })
  .strict();

export const CachePricingSpecSchema = z
  .object({
    state: VerificationStateSchema,
    supported: CapabilitySupportSchema,
    cachedInputPer1M: NonNegativeNullableNumberSchema,
    cacheWrite30mPer1M: NonNegativeNullableNumberSchema,
    cacheWrite12hPer1M: NonNegativeNullableNumberSchema,
    cacheWrite5mPer1M: NonNegativeNullableNumberSchema,
    cacheWrite1hPer1M: NonNegativeNullableNumberSchema,
    minPrefixTokens: z.number().int().positive().nullable(),
    ttlNotes: z.string().trim().min(1).nullable(),
    automaticKvCache: z.boolean(),
  })
  .strict()
  .superRefine((cache, ctx) => {
    const hasNumericRate =
      cache.cachedInputPer1M !== null ||
      cache.cacheWrite30mPer1M !== null ||
      cache.cacheWrite12hPer1M !== null ||
      cache.cacheWrite5mPer1M !== null ||
      cache.cacheWrite1hPer1M !== null;

    if (
      (cache.state !== "verified" || cache.supported !== "supported") &&
      hasNumericRate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Unverified or unsupported cache pricing must preserve all numeric rates as null.",
      });
    }
  });

export const BatchPricingSpecSchema = z
  .object({
    state: VerificationStateSchema,
    supported: CapabilitySupportSchema,
    discountFraction: z.number().finite().min(0).max(1).nullable(),
    batchInputPer1M: NonNegativeNullableNumberSchema,
    batchOutputPer1M: NonNegativeNullableNumberSchema,
    batchCachedInputPer1M: NonNegativeNullableNumberSchema,
    turnAroundHours: z.number().int().positive().nullable(),
    stackableWithCache: CapabilitySupportSchema,
    endpointRestriction: z.string().trim().min(1).nullable(),
  })
  .strict()
  .superRefine((batch, ctx) => {
    const hasDiscountedRate =
      batch.batchInputPer1M !== null ||
      batch.batchOutputPer1M !== null ||
      batch.batchCachedInputPer1M !== null;

    if (
      (batch.state !== "verified" || batch.supported !== "supported") &&
      (hasDiscountedRate || batch.discountFraction !== null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Unverified or unsupported batch pricing must keep batch rates and discountFraction as null.",
      });
    }
  });

export const PricingRecordSchema = z
  .object({
    id: z.string().trim().min(1),
    currency: z.literal("USD"),
    unit: z.literal("1M_tokens"),
    standardVerificationState: VerificationStateSchema,
    standardRate: TokenRateSetSchema,
    contextTiers: z.array(ContextTierRateSchema),
    timeWindows: z.array(TimeWindowRateSchema),
    effectiveSchedules: z.array(EffectiveScheduleSchema),
    regionalModifiers: z.array(RegionalModifierSchema),
    cache: CachePricingSpecSchema,
    batch: BatchPricingSpecSchema,
    conditions: z.array(z.string().trim().min(1)),
    sources: z.array(SourceCitationSchema).min(1),
    checkedAt: IsoDateSchema,
    effectiveDate: IsoDateSchema.nullable(),
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.standardVerificationState === "verified") {
      if (
        record.standardRate.inputPer1M === null ||
        record.standardRate.outputPer1M === null
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Verified standard pricing requires non-null inputPer1M and outputPer1M.",
        });
      }
    } else if (
      record.standardRate.inputPer1M !== null ||
      record.standardRate.outputPer1M !== null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Unverified or unavailable standard pricing must keep inputPer1M and outputPer1M as null (never 0).",
      });
    }
  });

export const ProviderMetadataSchema = z
  .object({
    id: ProviderIdSchema,
    displayName: z.string().trim().min(1),
    hostingPlatform: HostingPlatformSchema,
    isThirdPartyHost: z.boolean(),
    officialModelDocsUrl: z.string().url(),
    officialPricingUrl: z.string().url(),
    cacheDocsUrl: z.string().url().nullable(),
    batchDocsUrl: z.string().url().nullable(),
    activeCountExceptionNote: z.string().trim().min(1).nullable(),
    summaryNotes: z.array(z.string().trim().min(1)),
    checkedAt: IsoDateSchema,
  })
  .strict();

export const ModelCatalogEntrySchema = z
  .object({
    id: z.string().trim().min(1),
    provider: ProviderIdSchema,
    hostingPlatform: HostingPlatformSchema,
    displayName: z.string().trim().min(1),
    apiModelId: z.string().trim().min(1),
    apiAliases: z.array(z.string().trim().min(1)),
    modelCreator: z.string().trim().min(1),
    modelFamily: z.string().trim().min(1),
    catalogGrouping: CatalogGroupingSchema,
    isOpenWeight: z.union([z.boolean(), z.literal("unverified")]),
    licenseName: z.string().trim().min(1).nullable(),
    licenseState: VerificationStateSchema,
    licenseSource: SourceCitationSchema.nullable(),
    lifecycle: LifecycleStatusSchema,
    deprecationDate: IsoDateSchema.nullable(),
    retirementDate: IsoDateSchema.nullable(),
    lifecycleNote: z.string().trim().min(1).nullable(),
    contextWindowTokens: z.number().int().positive().nullable(),
    maxOutputTokens: z.number().int().positive().nullable(),
    pricingId: z.string().trim().min(1),
    capabilities: CapabilityMatrixSchema,
    verification: VerificationMatrixSchema,
    identitySource: SourceCitationSchema,
    capabilitySource: SourceCitationSchema.nullable(),
    notes: z.array(z.string().trim().min(1)),
  })
  .strict()
  .superRefine((model, ctx) => {
    if (
      model.verification.contextWindow !== "verified" &&
      model.contextWindowTokens !== null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Unverified or unavailable contextWindow must keep contextWindowTokens as null.",
      });
    }
    if (
      model.licenseState === "verified" &&
      (!model.licenseName || !model.licenseSource)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Verified open-weight license requires both licenseName and licenseSource.",
      });
    }
    if (model.isOpenWeight === true && model.licenseState !== "verified") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "isOpenWeight cannot be true when licenseState is not verified.",
      });
    }
  });

export const ModelTierPlacementSchema = z
  .object({
    id: z.string().trim().min(1),
    task: TaskTypeSchema,
    modelId: z.string().trim().min(1),
    assignedBand: z.union([QualityBandSchema, z.literal("unverified")]),
    benchmarkState: VerificationStateSchema,
    eligibleForRecommendation: z.boolean(),
    evidenceSource: SourceCitationSchema.nullable(),
    evidenceDateOrVersion: z.string().trim().min(1).nullable(),
    justification: z.string().trim().min(1),
    limitations: z.string().trim().min(1),
    confidence: z.enum(["high", "medium", "low", "none"]),
  })
  .strict()
  .superRefine((placement, ctx) => {
    if (
      (placement.assignedBand === "unverified" ||
        placement.benchmarkState !== "verified") &&
      placement.eligibleForRecommendation
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Unverified task placements cannot be marked eligibleForRecommendation: true.",
      });
    }
    if (placement.eligibleForRecommendation && !placement.evidenceSource) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Eligible task placements require an official or benchmark evidenceSource.",
      });
    }
  });

export interface CatalogValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCatalogIntegrity(input: {
  providers: Record<ProviderId, ProviderMetadata>;
  pricingRecords: Record<string, PricingRecord>;
  models: ModelCatalogEntry[];
  tierPlacements: ModelTierPlacement[];
}): CatalogValidationResult {
  const errors: string[] = [];

  for (const [key, provider] of Object.entries(input.providers)) {
    const parsed = ProviderMetadataSchema.safeParse(provider);
    if (!parsed.success) {
      errors.push(`Provider ${key}: ${parsed.error.issues[0]?.message}`);
    } else if (parsed.data.id !== key) {
      errors.push(`Provider key ${key} does not match provider.id.`);
    }
  }

  for (const [key, pricing] of Object.entries(input.pricingRecords)) {
    const parsed = PricingRecordSchema.safeParse(pricing);
    if (!parsed.success) {
      errors.push(`Pricing ${key}: ${parsed.error.issues[0]?.message}`);
    } else if (parsed.data.id !== key) {
      errors.push(`Pricing key ${key} does not match pricing.id.`);
    }
  }

  const seenModelIds = new Set<string>();
  const seenProviderApiIds = new Set<string>();
  const representedProviders = new Set<ProviderId>();
  const modelById = new Map<string, ModelCatalogEntry>();

  for (const model of input.models) {
    const parsed = ModelCatalogEntrySchema.safeParse(model);
    if (!parsed.success) {
      errors.push(`Model ${model.id}: ${parsed.error.issues[0]?.message}`);
      continue;
    }

    if (seenModelIds.has(model.id)) {
      errors.push(`Duplicate internal model ID: ${model.id}`);
    }
    seenModelIds.add(model.id);

    const providerApiKey = `${model.provider}:${model.apiModelId}`;
    if (seenProviderApiIds.has(providerApiKey)) {
      errors.push(`Duplicate provider/API model ID pair: ${providerApiKey}`);
    }
    seenProviderApiIds.add(providerApiKey);

    const providerMeta = input.providers[model.provider];
    if (!providerMeta) {
      errors.push(`Model ${model.id} references missing provider ${model.provider}.`);
    } else if (providerMeta.hostingPlatform !== model.hostingPlatform) {
      errors.push(
        `Model ${model.id} hostingPlatform ${model.hostingPlatform} mismatches provider ${providerMeta.hostingPlatform}.`,
      );
    }
    representedProviders.add(model.provider);

    const pricingRecord = input.pricingRecords[model.pricingId];
    if (!pricingRecord) {
      errors.push(
        `Model ${model.id} references missing pricingId ${model.pricingId}.`,
      );
    } else {
      if (
        pricingRecord.standardVerificationState !==
        model.verification.standardPricing
      ) {
        errors.push(
          `Model ${model.id} standardPricing state mismatches pricing record ${model.pricingId}.`,
        );
      }
      if (pricingRecord.cache.state !== model.verification.cachePricing) {
        errors.push(
          `Model ${model.id} cachePricing state mismatches pricing record ${model.pricingId}.`,
        );
      }
      if (pricingRecord.batch.state !== model.verification.batchPricing) {
        errors.push(
          `Model ${model.id} batchPricing state mismatches pricing record ${model.pricingId}.`,
        );
      }
    }

    modelById.set(model.id, model);
  }

  const expectedProviders: ProviderId[] = [
    "openai",
    "anthropic",
    "google",
    "mistral",
    "deepseek",
    "together",
  ];
  for (const pid of expectedProviders) {
    if (!representedProviders.has(pid)) {
      errors.push(`Provider ${pid} has no entries in the model catalog.`);
    }
  }

  const seenPlacementIds = new Set<string>();
  const seenTaskModelPairs = new Set<string>();

  for (const placement of input.tierPlacements) {
    const parsed = ModelTierPlacementSchema.safeParse(placement);
    if (!parsed.success) {
      errors.push(
        `TierPlacement ${placement.id}: ${parsed.error.issues[0]?.message}`,
      );
      continue;
    }

    if (seenPlacementIds.has(placement.id)) {
      errors.push(`Duplicate tier placement ID: ${placement.id}`);
    }
    seenPlacementIds.add(placement.id);

    const taskModelKey = `${placement.task}:${placement.modelId}`;
    if (seenTaskModelPairs.has(taskModelKey)) {
      errors.push(`Duplicate (task, modelId) placement: ${taskModelKey}`);
    }
    seenTaskModelPairs.add(taskModelKey);

    const model = modelById.get(placement.modelId);
    if (!model) {
      errors.push(
        `TierPlacement ${placement.id} references missing model ${placement.modelId}.`,
      );
      continue;
    }

    if (placement.eligibleForRecommendation) {
      if (model.lifecycle === "deprecated" || model.lifecycle === "retired") {
        errors.push(
          `Deprecated/retired model ${model.id} cannot have eligibleForRecommendation: true.`,
        );
      }
      if (model.verification.standardPricing !== "verified") {
        errors.push(
          `Model ${model.id} without verified standard pricing cannot have eligibleForRecommendation: true.`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
