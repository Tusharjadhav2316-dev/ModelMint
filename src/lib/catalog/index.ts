import { MODEL_CATALOG } from "@/lib/catalog/models";
import { PRICING_RECORDS } from "@/lib/catalog/pricing";
import {
  CATALOG_CHECKED_DATE,
  PROVIDER_LIST,
  PROVIDERS,
} from "@/lib/catalog/providers";
import { MODEL_TIER_PLACEMENTS } from "@/lib/catalog/tiers";
import { validateCatalogIntegrity } from "@/lib/catalog/validation";
import type {
  BatchSavingsOptions,
  BatchSavingsResult,
  CacheSavingsOptions,
  CacheSavingsResult,
  CapabilityKey,
  CatalogLifecycleCounts,
  ContextTierRate,
  EligibilityCheckOptions,
  EligibilityResult,
  ModelCatalogEntry,
  ModelTierPlacement,
  PricingContextOptions,
  PricingRecord,
  ProviderId,
  ResolvedRateResult,
  StandardCostResult,
  TaskType,
} from "@/lib/types/catalog";
import type { QualityBand } from "@/lib/types/database";

export {
  CATALOG_CHECKED_DATE,
  MODEL_CATALOG,
  MODEL_TIER_PLACEMENTS,
  PRICING_RECORDS,
  PROVIDERS,
  PROVIDER_LIST,
  validateCatalogIntegrity,
};

export * from "@/lib/catalog/validation";

const QUALITY_BAND_RANK: Record<QualityBand, number> = {
  basic: 1,
  standard: 2,
  high: 3,
  frontier: 4,
};

function roundUsd(value: number): number {
  return Number(value.toFixed(10));
}

export function validateCatalog() {
  return validateCatalogIntegrity({
    providers: PROVIDERS,
    pricingRecords: PRICING_RECORDS,
    models: MODEL_CATALOG,
    tierPlacements: MODEL_TIER_PLACEMENTS,
  });
}

export function getModelById(modelId: string): ModelCatalogEntry | undefined {
  return MODEL_CATALOG.find((model) => model.id === modelId);
}

export function getModelByApiId(
  provider: ProviderId,
  apiModelIdOrAlias: string,
): ModelCatalogEntry | undefined {
  return MODEL_CATALOG.find(
    (model) =>
      model.provider === provider &&
      (model.apiModelId === apiModelIdOrAlias ||
        model.apiAliases.includes(apiModelIdOrAlias)),
  );
}

export function getPricingForModel(
  modelId: string,
): PricingRecord | undefined {
  const model = getModelById(modelId);
  if (!model) return undefined;
  return PRICING_RECORDS[model.pricingId];
}

export function getTierPlacement(
  modelId: string,
  task: TaskType,
): ModelTierPlacement | undefined {
  return MODEL_TIER_PLACEMENTS.find(
    (placement) => placement.modelId === modelId && placement.task === task,
  );
}

export function getCatalogLifecycleCounts(
  models: ModelCatalogEntry[] = MODEL_CATALOG,
): CatalogLifecycleCounts {
  const counts: CatalogLifecycleCounts = {
    active: 0,
    preview: 0,
    deprecated: 0,
    retired: 0,
    total: models.length,
  };

  for (const model of models) {
    counts[model.lifecycle] += 1;
  }

  return counts;
}

export function getCatalogCountsByProvider(
  models: ModelCatalogEntry[] = MODEL_CATALOG,
): Record<ProviderId, CatalogLifecycleCounts> {
  const result: Record<ProviderId, CatalogLifecycleCounts> = {
    openai: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
    anthropic: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
    google: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
    mistral: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
    deepseek: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
    together: { active: 0, preview: 0, deprecated: 0, retired: 0, total: 0 },
  };

  for (const model of models) {
    result[model.provider][model.lifecycle] += 1;
    result[model.provider].total += 1;
  }

  return result;
}

export function meetsQualityBand(
  assignedBand: QualityBand | "unverified",
  requiredBand: QualityBand,
): boolean {
  if (assignedBand === "unverified") return false;
  return QUALITY_BAND_RANK[assignedBand] >= QUALITY_BAND_RANK[requiredBand];
}

export function checkModelEligibility(
  modelId: string,
  options: EligibilityCheckOptions = {},
): EligibilityResult {
  const reasons: string[] = [];
  const model = getModelById(modelId);

  if (!model) {
    return { eligible: false, reasons: [`Unknown model ID: ${modelId}`] };
  }

  if (model.lifecycle === "deprecated" || model.lifecycle === "retired") {
    reasons.push(
      `Model lifecycle is ${model.lifecycle}; deprecated and retired models are never recommended.`,
    );
  } else if (model.lifecycle === "preview" && !options.includePreview) {
    reasons.push(
      "Model is in preview lifecycle and is excluded from default active recommendations.",
    );
  }

  if (model.verification.identity !== "verified") {
    reasons.push("Model identity is not verified.");
  }

  const pricing = PRICING_RECORDS[model.pricingId];
  if (
    !pricing ||
    model.verification.standardPricing !== "verified" ||
    pricing.standardVerificationState !== "verified" ||
    pricing.standardRate.inputPer1M === null ||
    pricing.standardRate.outputPer1M === null
  ) {
    reasons.push(
      "Standard pricing is unverified or null; model cannot enter cost optimization.",
    );
  }

  if (options.requiredCapabilities) {
    for (const cap of options.requiredCapabilities) {
      const support = model.capabilities[cap];
      if (support !== "supported") {
        reasons.push(
          `Required capability "${cap}" is "${support}" (must be explicitly "supported").`,
        );
      }
    }
  }

  if (options.task) {
    const placement = getTierPlacement(model.id, options.task);
    if (!placement) {
      reasons.push(`No tier placement recorded for task "${options.task}".`);
    } else {
      if (placement.benchmarkState !== "verified") {
        reasons.push(
          `Benchmark evidence for task "${options.task}" is ${placement.benchmarkState}.`,
        );
      }
      if (!placement.eligibleForRecommendation) {
        reasons.push(
          `Model is marked ineligible for task "${options.task}" recommendations.`,
        );
      }
      if (placement.assignedBand === "unverified") {
        reasons.push(
          `Assigned quality band for task "${options.task}" is unverified.`,
        );
      } else if (
        options.requiredQualityBand &&
        !meetsQualityBand(placement.assignedBand, options.requiredQualityBand)
      ) {
        reasons.push(
          `Quality band "${placement.assignedBand}" does not meet required floor "${options.requiredQualityBand}".`,
        );
      }
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

export function isModelRecommendable(
  modelId: string,
  options: EligibilityCheckOptions = {},
): boolean {
  return checkModelEligibility(modelId, options).eligible;
}

export function getEligibleModelsForTask(
  task: TaskType,
  requiredQualityBand: QualityBand,
  options: Omit<EligibilityCheckOptions, "task" | "requiredQualityBand"> = {},
): ModelCatalogEntry[] {
  return MODEL_CATALOG.filter((model) =>
    isModelRecommendable(model.id, {
      ...options,
      task,
      requiredQualityBand,
    }),
  );
}

function isValidCalendarIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function findMatchingContextTiers(
  pricing: PricingRecord,
  promptTokens?: number,
): ContextTierRate[] {
  if (
    promptTokens === undefined ||
    !Number.isFinite(promptTokens) ||
    promptTokens < 0 ||
    pricing.contextTiers.length === 0
  ) {
    return [];
  }

  return pricing.contextTiers.filter(
    (tier) =>
      promptTokens >= tier.minPromptTokens &&
      (tier.maxPromptTokens === null || promptTokens <= tier.maxPromptTokens),
  );
}

function emptyResolvedRate(
  reason: string,
  overrides: Partial<ResolvedRateResult> = {},
): ResolvedRateResult {
  return {
    pricingAvailable: false,
    reason,
    inputPer1M: null,
    outputPer1M: null,
    cachedInputPer1M: null,
    appliedContextTierId: null,
    appliedTimeWindowId: null,
    appliedScheduleId: null,
    appliedRegionalModifierId: null,
    ...overrides,
  };
}

export function resolveApplicableRate(
  pricing: PricingRecord,
  options: PricingContextOptions = {},
): ResolvedRateResult {
  if (
    pricing.standardVerificationState !== "verified" ||
    pricing.standardRate.inputPer1M === null ||
    pricing.standardRate.outputPer1M === null
  ) {
    return emptyResolvedRate(
      "Standard pricing is unverified or unavailable (null).",
    );
  }

  const activeConditionalAxes =
    (pricing.effectiveSchedules.length > 0 ? 1 : 0) +
    (pricing.contextTiers.length > 0 ? 1 : 0) +
    (pricing.timeWindows.length > 0 ? 1 : 0);

  if (activeConditionalAxes > 1) {
    return emptyResolvedRate(
      "Pricing record defines multiple conditional rate axes (schedules, context tiers, or time windows) without a combined matrix; failing closed to prevent silent rate overwrite.",
    );
  }

  if (
    options.promptTokensPerRequest !== undefined &&
    (!Number.isFinite(options.promptTokensPerRequest) ||
      options.promptTokensPerRequest < 0)
  ) {
    return emptyResolvedRate(
      "promptTokensPerRequest must be a finite non-negative number when provided.",
    );
  }

  let inputPer1M = pricing.standardRate.inputPer1M;
  let outputPer1M = pricing.standardRate.outputPer1M;
  let cachedInputPer1M =
    pricing.cache.state === "verified" && pricing.cache.supported === "supported"
      ? pricing.cache.cachedInputPer1M
      : null;

  let appliedScheduleId: string | null = null;
  if (pricing.effectiveSchedules.length > 0) {
    if (!options.evaluationDate) {
      return emptyResolvedRate(
        "Explicit evaluationDate (YYYY-MM-DD) is required for pricing records with effective date schedules.",
      );
    }

    if (!isValidCalendarIsoDate(options.evaluationDate)) {
      return emptyResolvedRate(
        `Invalid evaluationDate "${options.evaluationDate}"; expected a valid calendar date in YYYY-MM-DD format.`,
      );
    }

    const evalDate = options.evaluationDate;
    const matchingSchedules = pricing.effectiveSchedules.filter((schedule) => {
      const afterStart =
        schedule.validFrom === null || evalDate >= schedule.validFrom;
      const beforeEnd =
        schedule.validUntil === null || evalDate <= schedule.validUntil;
      return afterStart && beforeEnd;
    });

    if (matchingSchedules.length === 0) {
      return emptyResolvedRate(
        `No effective pricing schedule covers evaluationDate "${evalDate}".`,
      );
    }

    if (matchingSchedules.length > 1) {
      return emptyResolvedRate(
        `Ambiguous overlapping effective schedules match evaluationDate "${evalDate}".`,
      );
    }

    const matchedSchedule = matchingSchedules[0];
    if (
      matchedSchedule.state !== "verified" ||
      matchedSchedule.inputPer1M === null ||
      matchedSchedule.outputPer1M === null
    ) {
      return emptyResolvedRate(
        `Matched effective schedule "${matchedSchedule.id}" has unverified rates.`,
        { appliedScheduleId: matchedSchedule.id },
      );
    }

    inputPer1M = matchedSchedule.inputPer1M;
    outputPer1M = matchedSchedule.outputPer1M;
    appliedScheduleId = matchedSchedule.id;
  }

  let appliedContextTierId: string | null = null;
  if (
    pricing.contextTiers.length > 0 &&
    options.promptTokensPerRequest !== undefined
  ) {
    const matchingTiers = findMatchingContextTiers(
      pricing,
      options.promptTokensPerRequest,
    );

    if (matchingTiers.length === 0) {
      return emptyResolvedRate(
        `No verified context tier covers promptTokensPerRequest=${options.promptTokensPerRequest}.`,
        { appliedScheduleId },
      );
    }

    if (matchingTiers.length > 1) {
      return emptyResolvedRate(
        `Ambiguous overlapping context tiers match promptTokensPerRequest=${options.promptTokensPerRequest}.`,
        { appliedScheduleId },
      );
    }

    const matchedTier = matchingTiers[0];
    if (
      matchedTier.state !== "verified" ||
      matchedTier.inputPer1M === null ||
      matchedTier.outputPer1M === null
    ) {
      return emptyResolvedRate(
        `Matched context tier "${matchedTier.id}" is unverified.`,
        {
          appliedContextTierId: matchedTier.id,
          appliedScheduleId,
        },
      );
    }

    inputPer1M = matchedTier.inputPer1M;
    outputPer1M = matchedTier.outputPer1M;
    if (matchedTier.cachedInputPer1M !== undefined) {
      cachedInputPer1M = matchedTier.cachedInputPer1M;
    }
    appliedContextTierId = matchedTier.id;
  }

  let appliedTimeWindowId: string | null = null;
  if (options.timeWindow) {
    if (pricing.timeWindows.length === 0) {
      return emptyResolvedRate(
        `Time window "${options.timeWindow}" is not defined for pricing "${pricing.id}".`,
        {
          appliedContextTierId,
          appliedScheduleId,
        },
      );
    }

    const matchedWindow = pricing.timeWindows.find(
      (window) => window.label === options.timeWindow,
    );
    if (!matchedWindow) {
      return emptyResolvedRate(
        `Time window "${options.timeWindow}" is unavailable for pricing "${pricing.id}".`,
        {
          appliedContextTierId,
          appliedScheduleId,
        },
      );
    }

    if (
      matchedWindow.state !== "verified" ||
      matchedWindow.inputPer1M === null ||
      matchedWindow.outputPer1M === null
    ) {
      return emptyResolvedRate(
        `Matched time window "${matchedWindow.id}" is unverified.`,
        {
          appliedContextTierId,
          appliedTimeWindowId: matchedWindow.id,
          appliedScheduleId,
        },
      );
    }

    inputPer1M = matchedWindow.inputPer1M;
    outputPer1M = matchedWindow.outputPer1M;
    if (matchedWindow.cachedInputPer1M !== null) {
      cachedInputPer1M = matchedWindow.cachedInputPer1M;
    }
    appliedTimeWindowId = matchedWindow.id;
  }

  let appliedRegionalModifierId: string | null = null;
  if (options.regionalModifierId) {
    const matchedModifier = pricing.regionalModifiers.find(
      (mod) => mod.id === options.regionalModifierId,
    );
    if (!matchedModifier) {
      return emptyResolvedRate(
        `Regional modifier "${options.regionalModifierId}" is not defined for pricing "${pricing.id}".`,
        {
          appliedContextTierId,
          appliedTimeWindowId,
          appliedScheduleId,
        },
      );
    }
    if (matchedModifier.state !== "verified") {
      return emptyResolvedRate(
        `Regional modifier "${matchedModifier.id}" is unverified.`,
        {
          appliedContextTierId,
          appliedTimeWindowId,
          appliedScheduleId,
          appliedRegionalModifierId: matchedModifier.id,
        },
      );
    }
    if (!matchedModifier.appliesTo.standard) {
      return emptyResolvedRate(
        `Regional modifier "${matchedModifier.id}" does not apply to standard pricing.`,
        {
          appliedContextTierId,
          appliedTimeWindowId,
          appliedScheduleId,
          appliedRegionalModifierId: matchedModifier.id,
        },
      );
    }

    inputPer1M = roundUsd(inputPer1M * matchedModifier.multiplier);
    outputPer1M = roundUsd(outputPer1M * matchedModifier.multiplier);
    cachedInputPer1M =
      cachedInputPer1M !== null && matchedModifier.appliesTo.cache
        ? roundUsd(cachedInputPer1M * matchedModifier.multiplier)
        : null;
    appliedRegionalModifierId = matchedModifier.id;
  }

  return {
    pricingAvailable: true,
    inputPer1M,
    outputPer1M,
    cachedInputPer1M,
    appliedContextTierId,
    appliedTimeWindowId,
    appliedScheduleId,
    appliedRegionalModifierId,
  };
}

export function calculateStandardCost(
  pricing: PricingRecord,
  params: PricingContextOptions & {
    inputTokens: number;
    outputTokens: number;
  },
): StandardCostResult {
  if (
    !Number.isFinite(params.inputTokens) ||
    !Number.isFinite(params.outputTokens) ||
    params.inputTokens < 0 ||
    params.outputTokens < 0
  ) {
    return {
      calculable: false,
      reason: "Token counts must be finite non-negative numbers.",
      inputCostUsd: null,
      outputCostUsd: null,
      totalCostUsd: null,
      resolvedRate: emptyResolvedRate(
        "Token counts must be finite non-negative numbers.",
      ),
    };
  }

  const resolvedRate = resolveApplicableRate(pricing, params);
  if (
    !resolvedRate.pricingAvailable ||
    resolvedRate.inputPer1M === null ||
    resolvedRate.outputPer1M === null
  ) {
    return {
      calculable: false,
      reason: resolvedRate.reason ?? "Pricing unavailable.",
      inputCostUsd: null,
      outputCostUsd: null,
      totalCostUsd: null,
      resolvedRate,
    };
  }

  const inputCostUsd = roundUsd(
    (params.inputTokens / 1_000_000) * resolvedRate.inputPer1M,
  );
  const outputCostUsd = roundUsd(
    (params.outputTokens / 1_000_000) * resolvedRate.outputPer1M,
  );

  return {
    calculable: true,
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: roundUsd(inputCostUsd + outputCostUsd),
    resolvedRate,
  };
}

function pickTierOrBaseRate(
  tierRate: number | null | undefined,
  baseRate: number | null,
): number | null {
  return tierRate !== undefined ? tierRate : baseRate;
}

function resolveCacheWriteRatePer1M(
  pricing: PricingRecord,
  matchedTier: ContextTierRate | undefined,
  ttl: CacheSavingsOptions["cacheWriteTtl"],
): number | null {
  if (pricing.cache.automaticKvCache) {
    return 0;
  }

  if (!matchedTier) {
    if (ttl === "5m") return pricing.cache.cacheWrite5mPer1M;
    if (ttl === "1h") return pricing.cache.cacheWrite1hPer1M;
    if (ttl === "30m") return pricing.cache.cacheWrite30mPer1M;
    if (ttl === "12h") return pricing.cache.cacheWrite12hPer1M;
    return null;
  }

  if (ttl === "5m") {
    return pickTierOrBaseRate(
      matchedTier.cacheWrite5mPer1M,
      pricing.cache.cacheWrite5mPer1M,
    );
  }
  if (ttl === "1h") {
    return pickTierOrBaseRate(
      matchedTier.cacheWrite1hPer1M,
      pricing.cache.cacheWrite1hPer1M,
    );
  }
  if (ttl === "30m") {
    return pickTierOrBaseRate(
      matchedTier.cacheWrite30mPer1M,
      pricing.cache.cacheWrite30mPer1M,
    );
  }
  if (ttl === "12h") {
    return pickTierOrBaseRate(
      matchedTier.cacheWrite12hPer1M,
      pricing.cache.cacheWrite12hPer1M,
    );
  }

  return null;
}

export function calculateCacheSavings(
  pricing: PricingRecord,
  options: CacheSavingsOptions,
): CacheSavingsResult {
  if (
    pricing.cache.state !== "verified" ||
    pricing.cache.supported !== "supported"
  ) {
    return {
      applicable: false,
      reason: `Cache pricing is ${pricing.cache.state} (${pricing.cache.supported}).`,
      baselineCachedSliceCostUsd: null,
      cacheReadCostUsd: null,
      cacheWritePremiumCostUsd: null,
      netCacheSavingsUsd: null,
    };
  }

  if (
    !Number.isFinite(options.cachedInputTokens) ||
    options.cachedInputTokens < 0 ||
    (options.cacheWriteTokens !== undefined &&
      (!Number.isFinite(options.cacheWriteTokens) ||
        options.cacheWriteTokens < 0))
  ) {
    return {
      applicable: false,
      reason: "Cache token counts must be non-negative finite numbers.",
      baselineCachedSliceCostUsd: null,
      cacheReadCostUsd: null,
      cacheWritePremiumCostUsd: null,
      netCacheSavingsUsd: null,
    };
  }

  if (pricing.cache.minPrefixTokens !== null) {
    const effectivePrefixTokens =
      options.prefixTokensPerRequest ?? options.promptTokensPerRequest;

    if (
      effectivePrefixTokens === undefined ||
      !Number.isFinite(effectivePrefixTokens) ||
      effectivePrefixTokens < 0
    ) {
      return {
        applicable: false,
        reason: `Prompt or prefix length per request is required to verify the ${pricing.cache.minPrefixTokens}-token minimum cacheable prefix.`,
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }

    if (effectivePrefixTokens < pricing.cache.minPrefixTokens) {
      return {
        applicable: false,
        reason: `Prefix/prompt tokens (${effectivePrefixTokens}) are below minimum cacheable prefix (${pricing.cache.minPrefixTokens}).`,
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }
  }

  const regionalModifier = options.regionalModifierId
    ? pricing.regionalModifiers.find(
        (mod) => mod.id === options.regionalModifierId,
      )
    : undefined;

  if (options.regionalModifierId) {
    if (!regionalModifier) {
      return {
        applicable: false,
        reason: `Regional modifier "${options.regionalModifierId}" is not defined for pricing "${pricing.id}".`,
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }
    if (regionalModifier.state !== "verified") {
      return {
        applicable: false,
        reason: `Regional modifier "${regionalModifier.id}" is unverified.`,
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }
    if (
      !regionalModifier.appliesTo.standard ||
      !regionalModifier.appliesTo.cache
    ) {
      return {
        applicable: false,
        reason: `Regional modifier "${regionalModifier.id}" does not have verified applicability across both standard and cache pricing.`,
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }
  }

  const resolvedRate = resolveApplicableRate(pricing, options);
  if (
    !resolvedRate.pricingAvailable ||
    resolvedRate.inputPer1M === null ||
    resolvedRate.cachedInputPer1M === null
  ) {
    return {
      applicable: false,
      reason:
        resolvedRate.reason ??
        "Resolved input or cached-input rate is unavailable.",
      baselineCachedSliceCostUsd: null,
      cacheReadCostUsd: null,
      cacheWritePremiumCostUsd: null,
      netCacheSavingsUsd: null,
    };
  }

  const writeTokens = options.cacheWriteTokens ?? 0;
  let writeRatePer1M = 0;

  if (writeTokens > 0 && !pricing.cache.automaticKvCache) {
    const matchingTiers = findMatchingContextTiers(
      pricing,
      options.promptTokensPerRequest,
    );
    const matchedTier =
      matchingTiers.length === 1 ? matchingTiers[0] : undefined;
    const resolvedWriteRate = resolveCacheWriteRatePer1M(
      pricing,
      matchedTier,
      options.cacheWriteTtl,
    );
    if (resolvedWriteRate === null) {
      return {
        applicable: false,
        reason:
          "Cache write pricing for the selected tier or TTL is unverified or null.",
        baselineCachedSliceCostUsd: null,
        cacheReadCostUsd: null,
        cacheWritePremiumCostUsd: null,
        netCacheSavingsUsd: null,
      };
    }
    writeRatePer1M = regionalModifier
      ? roundUsd(resolvedWriteRate * regionalModifier.multiplier)
      : resolvedWriteRate;
  }

  const baselineCachedSliceCostUsd = roundUsd(
    (options.cachedInputTokens / 1_000_000) * resolvedRate.inputPer1M,
  );
  const cacheReadCostUsd = roundUsd(
    (options.cachedInputTokens / 1_000_000) * resolvedRate.cachedInputPer1M,
  );
  const writePremiumRate = pricing.cache.automaticKvCache
    ? 0
    : Math.max(0, writeRatePer1M - resolvedRate.inputPer1M);
  const cacheWritePremiumCostUsd = roundUsd(
    (writeTokens / 1_000_000) * writePremiumRate,
  );

  return {
    applicable: true,
    baselineCachedSliceCostUsd,
    cacheReadCostUsd,
    cacheWritePremiumCostUsd,
    netCacheSavingsUsd: roundUsd(
      baselineCachedSliceCostUsd - cacheReadCostUsd - cacheWritePremiumCostUsd,
    ),
  };
}

export function calculateBatchSavings(
  pricing: PricingRecord,
  options: BatchSavingsOptions,
): BatchSavingsResult {
  if (
    pricing.batch.state !== "verified" ||
    pricing.batch.supported !== "supported"
  ) {
    return {
      applicable: false,
      reason: `Batch pricing is ${pricing.batch.state} (${pricing.batch.supported}).`,
      standardBatchSliceCostUsd: null,
      discountedBatchSliceCostUsd: null,
      batchSavingsUsd: null,
    };
  }

  if (
    pricing.batch.discountFraction === null ||
    pricing.batch.discountFraction === 0
  ) {
    return {
      applicable: false,
      reason:
        pricing.batch.discountFraction === 0
          ? "Batch jobs execute at standard serverless rates (0% discount)."
          : "Batch discount fraction is unverified (null).",
      standardBatchSliceCostUsd: null,
      discountedBatchSliceCostUsd: null,
      batchSavingsUsd: null,
    };
  }

  if (
    !Number.isFinite(options.batchInputTokens) ||
    !Number.isFinite(options.batchOutputTokens) ||
    options.batchInputTokens < 0 ||
    options.batchOutputTokens < 0
  ) {
    return {
      applicable: false,
      reason: "Batch token counts must be non-negative finite numbers.",
      standardBatchSliceCostUsd: null,
      discountedBatchSliceCostUsd: null,
      batchSavingsUsd: null,
    };
  }

  const regionalModifier = options.regionalModifierId
    ? pricing.regionalModifiers.find(
        (mod) => mod.id === options.regionalModifierId,
      )
    : undefined;

  if (options.regionalModifierId) {
    if (!regionalModifier) {
      return {
        applicable: false,
        reason: `Regional modifier "${options.regionalModifierId}" is not defined for pricing "${pricing.id}".`,
        standardBatchSliceCostUsd: null,
        discountedBatchSliceCostUsd: null,
        batchSavingsUsd: null,
      };
    }
    if (regionalModifier.state !== "verified") {
      return {
        applicable: false,
        reason: `Regional modifier "${regionalModifier.id}" is unverified.`,
        standardBatchSliceCostUsd: null,
        discountedBatchSliceCostUsd: null,
        batchSavingsUsd: null,
      };
    }
    if (
      !regionalModifier.appliesTo.standard ||
      !regionalModifier.appliesTo.batch
    ) {
      return {
        applicable: false,
        reason: `Regional modifier "${regionalModifier.id}" does not apply consistently to both standard and batch pricing.`,
        standardBatchSliceCostUsd: null,
        discountedBatchSliceCostUsd: null,
        batchSavingsUsd: null,
      };
    }
  }

  const resolvedStandard = resolveApplicableRate(pricing, options);
  if (
    !resolvedStandard.pricingAvailable ||
    resolvedStandard.inputPer1M === null ||
    resolvedStandard.outputPer1M === null
  ) {
    return {
      applicable: false,
      reason: resolvedStandard.reason ?? "Standard base pricing unavailable.",
      standardBatchSliceCostUsd: null,
      discountedBatchSliceCostUsd: null,
      batchSavingsUsd: null,
    };
  }

  const matchingTiers = findMatchingContextTiers(
    pricing,
    options.promptTokensPerRequest,
  );
  const matchedTier = matchingTiers.length === 1 ? matchingTiers[0] : undefined;
  let batchInputPer1M =
    matchedTier && matchedTier.batchInputPer1M !== undefined
      ? matchedTier.batchInputPer1M
      : pricing.batch.batchInputPer1M;
  let batchOutputPer1M =
    matchedTier && matchedTier.batchOutputPer1M !== undefined
      ? matchedTier.batchOutputPer1M
      : pricing.batch.batchOutputPer1M;

  if (batchInputPer1M === null || batchOutputPer1M === null) {
    return {
      applicable: false,
      reason:
        "Batch token rates for this context tier or model are unverified (null).",
      standardBatchSliceCostUsd: null,
      discountedBatchSliceCostUsd: null,
      batchSavingsUsd: null,
    };
  }

  if (regionalModifier) {
    batchInputPer1M = roundUsd(batchInputPer1M * regionalModifier.multiplier);
    batchOutputPer1M = roundUsd(batchOutputPer1M * regionalModifier.multiplier);
  }

  const standardBatchSliceCostUsd = roundUsd(
    (options.batchInputTokens / 1_000_000) * resolvedStandard.inputPer1M +
      (options.batchOutputTokens / 1_000_000) * resolvedStandard.outputPer1M,
  );
  const discountedBatchSliceCostUsd = roundUsd(
    (options.batchInputTokens / 1_000_000) * batchInputPer1M +
      (options.batchOutputTokens / 1_000_000) * batchOutputPer1M,
  );

  return {
    applicable: true,
    standardBatchSliceCostUsd,
    discountedBatchSliceCostUsd,
    batchSavingsUsd: roundUsd(
      standardBatchSliceCostUsd - discountedBatchSliceCostUsd,
    ),
  };
}

export function hasSupportedCapability(
  model: ModelCatalogEntry,
  capability: CapabilityKey,
): boolean {
  return model.capabilities[capability] === "supported";
}
