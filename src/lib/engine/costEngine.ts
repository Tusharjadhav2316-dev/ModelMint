import {
  calculateBatchSavings,
  calculateCacheSavings,
  calculateStandardCost,
  checkModelEligibility,
  getModelById,
  getPricingForModel,
  getTierPlacement,
  meetsQualityBand,
  MODEL_CATALOG,
  PROVIDERS,
  resolveApplicableRate,
} from "@/lib/catalog";
import type {
  CapabilityKey,
  ModelCatalogEntry,
  PricingRecord,
  TaskType,
} from "@/lib/types/catalog";
import type { CtaTier, QualityBand } from "@/lib/types/database";
import type {
  CachingPolicy,
  CostEngineOptions,
  EligibleCandidate,
  MeterlineScenarioPolicy,
  PortfolioCostAnalysis,
  RecommendedModelOption,
  RoutingPolicy,
  TokenCostBreakdown,
  WorkloadCostAnalysis,
} from "@/lib/types/engine";
import type { WorkloadItem } from "@/lib/types/workload";

export const DEFAULT_ROUTING_POLICY: RoutingPolicy = {
  enabled: true,
  easyTrafficShare: 0.6,
  assumptionSource:
    "Default heuristic assumes 60% of requests are straightforward (easy slice) and 40% remain at the higher capability tier (hard slice); neither traffic split is measured from user logs.",
};

export const DEFAULT_CACHING_POLICY: CachingPolicy = {
  warmHitShareOfPrefix: 0.85,
  preferredWriteTtl: "5m",
  assumptionSource:
    "Unmeasured default heuristic assuming 85% warm cache hits and 15% cache-write refreshes within repeated-prefix traffic; actual hit rates depend on concurrency and TTL duration (short 5m/30m TTLs may achieve lower hit rates under sparse or 24h-batched traffic).",
};

export const DEFAULT_METERLINE_POLICY: MeterlineScenarioPolicy = {
  discountFraction: 0.2,
  disclaimer:
    "Hypothetical 20% Meterline committed-capacity illustrative scenario only; not a verified public provider price or guaranteed discount.",
};

const QUALITY_BAND_RANK: Record<QualityBand, number> = {
  basic: 1,
  standard: 2,
  high: 3,
  frontier: 4,
};

const TASK_TO_CAPABILITY: Record<TaskType, CapabilityKey> = {
  chat: "chat",
  classification_extraction: "classificationExtraction",
  summarization: "summarization",
  code_generation: "coding",
  rag_qa: "ragQa",
  agentic_multistep: "agenticToolUse",
};

function roundPrecision(value: number): number {
  return Number(value.toFixed(10));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function resolveRoutingPolicy(
  partial?: Partial<RoutingPolicy>,
): RoutingPolicy {
  const easyTrafficShare =
    partial?.easyTrafficShare !== undefined
      ? clamp01(partial.easyTrafficShare)
      : DEFAULT_ROUTING_POLICY.easyTrafficShare;

  return {
    enabled: partial?.enabled ?? DEFAULT_ROUTING_POLICY.enabled,
    easyTrafficShare,
    assumptionSource:
      partial?.assumptionSource ?? DEFAULT_ROUTING_POLICY.assumptionSource,
  };
}

function resolveCachingPolicy(
  partial?: Partial<CachingPolicy>,
): CachingPolicy {
  const warmHitShareOfPrefix =
    partial?.warmHitShareOfPrefix !== undefined
      ? clamp01(partial.warmHitShareOfPrefix)
      : DEFAULT_CACHING_POLICY.warmHitShareOfPrefix;

  return {
    warmHitShareOfPrefix,
    preferredWriteTtl:
      partial?.preferredWriteTtl ?? DEFAULT_CACHING_POLICY.preferredWriteTtl,
    assumptionSource:
      partial?.assumptionSource ?? DEFAULT_CACHING_POLICY.assumptionSource,
  };
}

function resolveMeterlinePolicy(
  partial?: Partial<MeterlineScenarioPolicy>,
): MeterlineScenarioPolicy {
  const discountFraction =
    partial?.discountFraction !== undefined
      ? clamp01(partial.discountFraction)
      : DEFAULT_METERLINE_POLICY.discountFraction;

  return {
    discountFraction,
    disclaimer: partial?.disclaimer ?? DEFAULT_METERLINE_POLICY.disclaimer,
  };
}

function supportsWorkloadContext(
  model: ModelCatalogEntry,
  workload: WorkloadItem,
): { ok: boolean; reason?: string } {
  if (model.contextWindowTokens === null) {
    return {
      ok: false,
      reason: `${model.displayName} has an unverified context window.`,
    };
  }

  const totalTokensPerRequest =
    workload.avgInputTokensPerRequest + workload.avgOutputTokensPerRequest;

  if (workload.avgInputTokensPerRequest > model.contextWindowTokens) {
    return {
      ok: false,
      reason: `${model.displayName} context window (${model.contextWindowTokens.toLocaleString()}) is smaller than avg input (${workload.avgInputTokensPerRequest.toLocaleString()}).`,
    };
  }

  if (totalTokensPerRequest > model.contextWindowTokens) {
    return {
      ok: false,
      reason: `${model.displayName} context window (${model.contextWindowTokens.toLocaleString()}) is smaller than avg input+output (${totalTokensPerRequest.toLocaleString()}).`,
    };
  }

  if (
    model.maxOutputTokens !== null &&
    workload.avgOutputTokensPerRequest > model.maxOutputTokens
  ) {
    return {
      ok: false,
      reason: `${model.displayName} max output (${model.maxOutputTokens.toLocaleString()}) is smaller than avg output (${workload.avgOutputTokensPerRequest.toLocaleString()}).`,
    };
  }

  return { ok: true };
}

function resolvePreferredWriteTtl(
  pricing: PricingRecord,
  preferred: CachingPolicy["preferredWriteTtl"],
  explicitlyRequested: boolean,
  promptTokensPerRequest: number,
): CachingPolicy["preferredWriteTtl"] | undefined {
  if (pricing.cache.automaticKvCache || explicitlyRequested) {
    return preferred;
  }

  const matchedTier = pricing.contextTiers.find(
    (tier) =>
      promptTokensPerRequest >= tier.minPromptTokens &&
      (tier.maxPromptTokens === null ||
        promptTokensPerRequest <= tier.maxPromptTokens),
  );

  const checkTtl = (ttl: CachingPolicy["preferredWriteTtl"]): number | null => {
    if (!matchedTier) {
      if (ttl === "5m") return pricing.cache.cacheWrite5mPer1M;
      if (ttl === "30m") return pricing.cache.cacheWrite30mPer1M;
      if (ttl === "1h") return pricing.cache.cacheWrite1hPer1M;
      return pricing.cache.cacheWrite12hPer1M;
    }

    if (ttl === "5m") {
      return matchedTier.cacheWrite5mPer1M !== undefined
        ? matchedTier.cacheWrite5mPer1M
        : pricing.cache.cacheWrite5mPer1M;
    }
    if (ttl === "30m") {
      return matchedTier.cacheWrite30mPer1M !== undefined
        ? matchedTier.cacheWrite30mPer1M
        : pricing.cache.cacheWrite30mPer1M;
    }
    if (ttl === "1h") {
      return matchedTier.cacheWrite1hPer1M !== undefined
        ? matchedTier.cacheWrite1hPer1M
        : pricing.cache.cacheWrite1hPer1M;
    }
    return matchedTier.cacheWrite12hPer1M !== undefined
      ? matchedTier.cacheWrite12hPer1M
      : pricing.cache.cacheWrite12hPer1M;
  };

  if (checkTtl(preferred) !== null) {
    return preferred;
  }

  const fallbackOrder: Array<CachingPolicy["preferredWriteTtl"]> = [
    "5m",
    "30m",
    "1h",
    "12h",
  ];
  return fallbackOrder.find((candidateTtl) => checkTtl(candidateTtl) !== null);
}

interface SegmentOptimizationResult {
  postCacheAndBatchCostUsd: number;
  cachingDeltaUsd: number;
  batchDeltaUsd: number;
  notes: string[];
}

function optimizeTrafficSegment(params: {
  model: ModelCatalogEntry;
  pricing: PricingRecord;
  workload: WorkloadItem;
  requestShare: number;
  standardSegmentCostUsd: number;
  options: CostEngineOptions;
  cachingPolicy: CachingPolicy;
}): SegmentOptimizationResult {
  const {
    model,
    pricing,
    workload,
    requestShare,
    standardSegmentCostUsd,
    options,
    cachingPolicy,
  } = params;

  const notes: string[] = [];
  if (requestShare <= 0) {
    return {
      postCacheAndBatchCostUsd: 0,
      cachingDeltaUsd: 0,
      batchDeltaUsd: 0,
      notes,
    };
  }

  const segmentRequests = workload.monthlyRequests * requestShare;
  const segmentInputTokens = segmentRequests * workload.avgInputTokensPerRequest;
  const segmentOutputTokens =
    segmentRequests * workload.avgOutputTokensPerRequest;

  const repeatedPrefixShare = clamp01(workload.repeatedPrefixPercent / 100);
  const perRequestPrefixTokens = Math.floor(
    workload.avgInputTokensPerRequest * repeatedPrefixShare,
  );

  let cachingDeltaUsd = 0;
  let cachedReadTokens = 0;
  let cacheWriteTokens = 0;

  // Stage 3: Prompt Caching on eligible repeated-prefix input tokens
  if (repeatedPrefixShare > 0 && perRequestPrefixTokens > 0) {
    const totalPrefixInputTokens = segmentInputTokens * repeatedPrefixShare;
    const warmHitShare = cachingPolicy.warmHitShareOfPrefix;
    const candidateReadTokens = totalPrefixInputTokens * warmHitShare;
    const candidateWriteTokens = pricing.cache.automaticKvCache
      ? 0
      : totalPrefixInputTokens * (1 - warmHitShare);

    const writeTtl = resolvePreferredWriteTtl(
      pricing,
      cachingPolicy.preferredWriteTtl,
      options.cachingPolicy?.preferredWriteTtl !== undefined,
      workload.avgInputTokensPerRequest,
    );

    const cacheResult = calculateCacheSavings(pricing, {
      cachedInputTokens: candidateReadTokens,
      cacheWriteTokens: candidateWriteTokens,
      cacheWriteTtl: writeTtl,
      promptTokensPerRequest: workload.avgInputTokensPerRequest,
      prefixTokensPerRequest: perRequestPrefixTokens,
      evaluationDate: options.evaluationDate,
      timeWindow: options.timeWindow,
      regionalModifierId: options.regionalModifierId,
    });

    if (
      cacheResult.applicable &&
      cacheResult.netCacheSavingsUsd !== null &&
      (cacheResult.netCacheSavingsUsd > 0 || pricing.cache.automaticKvCache)
    ) {
      cachingDeltaUsd = Math.max(0, cacheResult.netCacheSavingsUsd);
      cachedReadTokens = candidateReadTokens;
      cacheWriteTokens = candidateWriteTokens;
    } else if (!cacheResult.applicable && cacheResult.reason) {
      notes.push(
        `Prompt caching skipped for ${model.displayName}: ${cacheResult.reason}`,
      );
    }
  }

  // Remaining uncached input tokens ensure strict token-level partitioning between caching & batch
  const uncachedInputTokens = Math.max(
    0,
    segmentInputTokens - cachedReadTokens - cacheWriteTokens,
  );

  // Stage 4: 24-Hour Batch Processing on deferrable fraction only
  const batchShare = clamp01(workload.batchEligiblePercent / 100);
  let batchDeltaUsd = 0;

  if (batchShare > 0) {
    const batchUncachedInputTokens = uncachedInputTokens * batchShare;
    const batchOutputTokens = segmentOutputTokens * batchShare;

    const batchResult = calculateBatchSavings(pricing, {
      batchInputTokens: batchUncachedInputTokens,
      batchOutputTokens,
      promptTokensPerRequest: workload.avgInputTokensPerRequest,
      evaluationDate: options.evaluationDate,
      timeWindow: options.timeWindow,
      regionalModifierId: options.regionalModifierId,
    });

    if (batchResult.applicable && batchResult.batchSavingsUsd !== null) {
      batchDeltaUsd = batchResult.batchSavingsUsd;

      // Apply batch discount to already-cached read tokens ONLY when explicitly stackable
      // and when a dedicated post-cache batch read rate is verified in catalog pricing.
      if (
        cachedReadTokens > 0 &&
        pricing.batch.stackableWithCache === "supported" &&
        pricing.batch.batchCachedInputPer1M !== null
      ) {
        const resolvedSync = resolveApplicableRate(pricing, {
          promptTokensPerRequest: workload.avgInputTokensPerRequest,
          evaluationDate: options.evaluationDate,
          timeWindow: options.timeWindow,
          regionalModifierId: options.regionalModifierId,
        });

        let batchCachedRate = pricing.batch.batchCachedInputPer1M;
        let modifierAllowsCachedBatch = true;

        if (options.regionalModifierId) {
          const mod = pricing.regionalModifiers.find(
            (m) => m.id === options.regionalModifierId,
          );
          if (
            !mod ||
            mod.state !== "verified" ||
            !mod.appliesTo.batch ||
            !mod.appliesTo.cache
          ) {
            modifierAllowsCachedBatch = false;
          } else {
            batchCachedRate = roundPrecision(batchCachedRate * mod.multiplier);
          }
        }

        if (
          modifierAllowsCachedBatch &&
          resolvedSync.pricingAvailable &&
          resolvedSync.cachedInputPer1M !== null &&
          batchCachedRate < resolvedSync.cachedInputPer1M
        ) {
          const batchCachedDelta = roundPrecision(
            ((resolvedSync.cachedInputPer1M - batchCachedRate) / 1_000_000) *
              (cachedReadTokens * batchShare),
          );
          batchDeltaUsd = roundPrecision(batchDeltaUsd + batchCachedDelta);
        }
      }
    } else if (!batchResult.applicable && batchResult.reason) {
      notes.push(
        `24h batch pricing skipped for ${model.displayName}: ${batchResult.reason}`,
      );
    }
  }

  const postCacheAndBatchCostUsd = roundPrecision(
    standardSegmentCostUsd - cachingDeltaUsd - batchDeltaUsd,
  );

  return {
    postCacheAndBatchCostUsd,
    cachingDeltaUsd: roundPrecision(cachingDeltaUsd),
    batchDeltaUsd: roundPrecision(batchDeltaUsd),
    notes,
  };
}

function buildBaselineUnavailableResult(
  workload: WorkloadItem,
  model: ModelCatalogEntry | undefined,
  reason: string,
): WorkloadCostAnalysis {
  return {
    workloadId: workload.id,
    workloadName: workload.name,
    taskType: workload.taskType,
    requiredQualityBand: workload.requiredQualityBand,
    baselineStatus: "unavailable",
    baselineUnavailableReason: reason,
    baselineModelId: workload.modelId,
    baselineModelName: model?.displayName ?? workload.modelId,
    baselineProvider: workload.provider,
    baselineCost: null,
    recommendationStatus: "unavailable",
    recommendationUnavailableReason:
      "Cannot rank optimization alternatives because baseline cost could not be resolved.",
    recommendedPrimaryModelId: null,
    recommendedPrimaryModelName: null,
    recommendedPrimaryProvider: null,
    topOptions: [],
    routing: {
      applied: false,
      easyModelId: null,
      easyModelName: null,
      easyTrafficShare: 0,
      hardModelId: null,
      hardModelName: null,
      hardTrafficShare: 0,
      reason: "Baseline pricing unavailable.",
    },
    leverBreakdown: null,
    verifiedOptimizedMonthlyUsd: null,
    annualVerifiedSavingsUsd: null,
    verifiedSavingsPercent: null,
    meterlineScenario: null,
    warnings: [reason],
    notes: [],
  };
}

export function evaluateWorkloadCost(
  workload: WorkloadItem,
  options: CostEngineOptions = {},
): WorkloadCostAnalysis {
  const routingPolicy = resolveRoutingPolicy(options.routingPolicy);
  const cachingPolicy = resolveCachingPolicy(options.cachingPolicy);
  const meterlinePolicy = resolveMeterlinePolicy(options.meterlinePolicy);

  const baselineModel = getModelById(workload.modelId);
  const baselinePricing = baselineModel
    ? getPricingForModel(baselineModel.id)
    : undefined;

  if (!baselineModel || !baselinePricing) {
    return buildBaselineUnavailableResult(
      workload,
      baselineModel,
      `Baseline model "${workload.modelId}" was not found in the verified catalog.`,
    );
  }

  if (baselineModel.provider !== workload.provider) {
    return buildBaselineUnavailableResult(
      workload,
      baselineModel,
      `Baseline model "${baselineModel.displayName}" belongs to provider "${baselineModel.provider}", not "${workload.provider}".`,
    );
  }

  if (
    !Number.isFinite(workload.monthlyRequests) ||
    !Number.isFinite(workload.avgInputTokensPerRequest) ||
    !Number.isFinite(workload.avgOutputTokensPerRequest) ||
    workload.monthlyRequests <= 0 ||
    workload.avgInputTokensPerRequest <= 0 ||
    workload.avgOutputTokensPerRequest <= 0
  ) {
    return buildBaselineUnavailableResult(
      workload,
      baselineModel,
      "Monthly requests and average input/output tokens must be positive finite numbers.",
    );
  }

  const totalInputTokens =
    workload.monthlyRequests * workload.avgInputTokensPerRequest;
  const totalOutputTokens =
    workload.monthlyRequests * workload.avgOutputTokensPerRequest;

  const baselineStd = calculateStandardCost(baselinePricing, {
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    promptTokensPerRequest: workload.avgInputTokensPerRequest,
    evaluationDate: options.evaluationDate,
    timeWindow: options.timeWindow,
    regionalModifierId: options.regionalModifierId,
  });

  if (
    !baselineStd.calculable ||
    baselineStd.inputCostUsd === null ||
    baselineStd.outputCostUsd === null ||
    baselineStd.totalCostUsd === null
  ) {
    return buildBaselineUnavailableResult(
      workload,
      baselineModel,
      baselineStd.reason ??
        `Verified baseline pricing is unavailable for "${baselineModel.displayName}".`,
    );
  }

  const baselineCost: TokenCostBreakdown = {
    inputCostUsd: baselineStd.inputCostUsd,
    outputCostUsd: baselineStd.outputCostUsd,
    totalCostUsd: baselineStd.totalCostUsd,
  };

  const warnings: string[] = [];
  const notes: string[] = [];

  if (baselineModel.lifecycle === "deprecated") {
    warnings.push(
      `${baselineModel.displayName} is deprecated; retained solely as baseline and excluded from recommendations.`,
    );
  } else if (baselineModel.lifecycle === "preview") {
    warnings.push(
      `${baselineModel.displayName} is a preview baseline and is excluded from default active recommendations.`,
    );
  }

  const baselineCtxCheck = supportsWorkloadContext(baselineModel, workload);
  if (!baselineCtxCheck.ok && baselineCtxCheck.reason) {
    warnings.push(baselineCtxCheck.reason);
  }

  // Evaluate all active eligible candidates in the catalog
  const requiredCapability = TASK_TO_CAPABILITY[workload.taskType];
  const eligibleCandidates: EligibleCandidate[] = [];

  for (const candidateModel of MODEL_CATALOG) {
    const eligibility = checkModelEligibility(candidateModel.id, {
      task: workload.taskType,
      requiredQualityBand: workload.requiredQualityBand,
      requiredCapabilities: [requiredCapability],
      includePreview: false,
    });

    if (!eligibility.eligible) {
      continue;
    }

    const ctxCheck = supportsWorkloadContext(candidateModel, workload);
    if (!ctxCheck.ok) {
      continue;
    }

    const placement = getTierPlacement(candidateModel.id, workload.taskType);
    if (!placement || placement.assignedBand === "unverified") {
      continue;
    }

    const candidatePricing = getPricingForModel(candidateModel.id);
    if (!candidatePricing) {
      continue;
    }

    const stdCost = calculateStandardCost(candidatePricing, {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      promptTokensPerRequest: workload.avgInputTokensPerRequest,
      evaluationDate: options.evaluationDate,
      timeWindow: options.timeWindow,
      regionalModifierId: options.regionalModifierId,
    });

    if (
      !stdCost.calculable ||
      stdCost.inputCostUsd === null ||
      stdCost.outputCostUsd === null ||
      stdCost.totalCostUsd === null
    ) {
      if (stdCost.reason) {
        warnings.push(
          `Skipped ${candidateModel.displayName}: ${stdCost.reason}`,
        );
      }
      continue;
    }

    eligibleCandidates.push({
      workload,
      modelId: candidateModel.id,
      apiModelId: candidateModel.apiModelId,
      displayName: candidateModel.displayName,
      provider: candidateModel.provider,
      providerDisplayName: PROVIDERS[candidateModel.provider].displayName,
      qualityBand: placement.assignedBand,
      contextWindowTokens: candidateModel.contextWindowTokens,
      standardCost: {
        inputCostUsd: stdCost.inputCostUsd,
        outputCostUsd: stdCost.outputCostUsd,
        totalCostUsd: stdCost.totalCostUsd,
      },
      tradeoffNote: placement.justification,
      limitations: placement.limitations,
    });
  }

  eligibleCandidates.sort((a, b) => {
    const costDiff = a.standardCost.totalCostUsd - b.standardCost.totalCostUsd;
    if (costDiff !== 0) return costDiff;
    const nameDiff = a.displayName.localeCompare(b.displayName);
    if (nameDiff !== 0) return nameDiff;
    return a.modelId.localeCompare(b.modelId);
  });

  if (eligibleCandidates.length === 0) {
    return {
      workloadId: workload.id,
      workloadName: workload.name,
      taskType: workload.taskType,
      requiredQualityBand: workload.requiredQualityBand,
      baselineStatus: "verified",
      baselineUnavailableReason: null,
      baselineModelId: baselineModel.id,
      baselineModelName: baselineModel.displayName,
      baselineProvider: baselineModel.provider,
      baselineCost,
      recommendationStatus: "unavailable",
      recommendationUnavailableReason: `No active catalog model with verified pricing satisfies task "${workload.taskType}", quality band "${workload.requiredQualityBand}", and prompt/output token limits.`,
      recommendedPrimaryModelId: null,
      recommendedPrimaryModelName: null,
      recommendedPrimaryProvider: null,
      topOptions: [],
      routing: {
        applied: false,
        easyModelId: null,
        easyModelName: null,
        easyTrafficShare: 0,
        hardModelId: null,
        hardModelName: null,
        hardTrafficShare: 0,
        reason: "No eligible active models available.",
      },
      leverBreakdown: null,
      verifiedOptimizedMonthlyUsd: null,
      annualVerifiedSavingsUsd: null,
      verifiedSavingsPercent: null,
      meterlineScenario: null,
      warnings,
      notes,
    };
  }

  const topOptions: RecommendedModelOption[] = eligibleCandidates
    .slice(0, 3)
    .map((candidate) => {
      const savingsUsd = roundPrecision(
        baselineCost.totalCostUsd - candidate.standardCost.totalCostUsd,
      );
      const savingsPct =
        baselineCost.totalCostUsd > 0
          ? roundPrecision((savingsUsd / baselineCost.totalCostUsd) * 100)
          : 0;

      return {
        modelId: candidate.modelId,
        apiModelId: candidate.apiModelId,
        displayName: candidate.displayName,
        provider: candidate.provider,
        providerDisplayName: candidate.providerDisplayName,
        qualityBand: candidate.qualityBand,
        contextWindowTokens: candidate.contextWindowTokens,
        estimatedMonthlyUsd: candidate.standardCost.totalCostUsd,
        estimatedMonthlySavingsVsBaselineUsd: savingsUsd,
        savingsPercentVsBaseline: savingsPct,
        tradeoffNote: candidate.tradeoffNote,
        limitations: candidate.limitations,
      };
    });

  // Determine sequential Stage 1 (Model Downgrade / Quality-Safe Selection) & Stage 2 (Routing Split)
  const cheapestCandidate = eligibleCandidates[0];
  const baselinePlacement = getTierPlacement(baselineModel.id, workload.taskType);
  const baselineValidCandidate = eligibleCandidates.find(
    (c) => c.modelId === baselineModel.id,
  );

  // Required quality upgrade or quality violation check
  const baselineViolatesFloor =
    !baselineValidCandidate ||
    !baselinePlacement ||
    baselinePlacement.assignedBand === "unverified" ||
    !meetsQualityBand(
      baselinePlacement.assignedBand,
      workload.requiredQualityBand,
    );

  if (baselineViolatesFloor) {
    notes.push(
      `Baseline model "${baselineModel.displayName}" does not qualify for "${workload.taskType}" at quality floor "${workload.requiredQualityBand}" (due to lifecycle, unverified evidence, context limits, or lower quality band); workload is moved cleanly to the lowest-cost eligible model.`,
    );
  }

  let primaryModelCandidate: EligibleCandidate = cheapestCandidate;
  let easyModelCandidate: EligibleCandidate = cheapestCandidate;
  let routingApplied = false;
  let routingReason =
    "Full traffic assigned to the lowest-cost model meeting the quality floor.";

  const canConsiderSplit =
    routingPolicy.enabled &&
    routingPolicy.easyTrafficShare > 0 &&
    routingPolicy.easyTrafficShare < 1 &&
    !baselineViolatesFloor &&
    baselineValidCandidate !== undefined;

  if (canConsiderSplit && baselineValidCandidate) {
    const baselineBandRank =
      QUALITY_BAND_RANK[baselineValidCandidate.qualityBand];
    const cheapestBandRank = QUALITY_BAND_RANK[cheapestCandidate.qualityBand];

    if (
      baselineBandRank > cheapestBandRank &&
      baselineValidCandidate.standardCost.totalCostUsd >
        cheapestCandidate.standardCost.totalCostUsd
    ) {
      // Choose cheapest active eligible model preserving the baseline's capability band for the hard slice
      const hardTierCandidates = eligibleCandidates.filter(
        (c) => QUALITY_BAND_RANK[c.qualityBand] >= baselineBandRank,
      );
      const selectedHardCandidate =
        hardTierCandidates[0] ?? baselineValidCandidate;

      if (selectedHardCandidate.modelId !== cheapestCandidate.modelId) {
        primaryModelCandidate = selectedHardCandidate;
        easyModelCandidate = cheapestCandidate;
        routingApplied = true;
        routingReason = `Conservative split routes ${Math.round(routingPolicy.easyTrafficShare * 100)}% easy traffic to ${cheapestCandidate.displayName} (${cheapestCandidate.qualityBand}) and retains ${Math.round((1 - routingPolicy.easyTrafficShare) * 100)}% hard traffic at ${selectedHardCandidate.qualityBand} tier (${selectedHardCandidate.displayName}).`;
      }
    }
  }

  // Stage 1: Model Downgrade / Primary Replacement (100% of traffic from baseline -> primaryModelCandidate)
  const costAfterStage1 = primaryModelCandidate.standardCost.totalCostUsd;
  const modelDowngradeDeltaUsd = roundPrecision(
    baselineCost.totalCostUsd - costAfterStage1,
  );

  // Stage 2: Quality-Aware Routing (easyShare moved from primaryModelCandidate -> easyModelCandidate)
  const easyShare = routingApplied ? routingPolicy.easyTrafficShare : 0;
  const hardShare = roundPrecision(1 - easyShare);

  const costAfterStage2 = routingApplied
    ? roundPrecision(
        hardShare * primaryModelCandidate.standardCost.totalCostUsd +
          easyShare * easyModelCandidate.standardCost.totalCostUsd,
      )
    : costAfterStage1;

  const qualityRoutingDeltaUsd = roundPrecision(
    costAfterStage1 - costAfterStage2,
  );

  // Stage 3 & Stage 4: Cache & Batch per disjoint traffic segment
  const hardModel = getModelById(primaryModelCandidate.modelId)!;
  const hardPricing = getPricingForModel(hardModel.id)!;
  const hardSegmentOpt = optimizeTrafficSegment({
    model: hardModel,
    pricing: hardPricing,
    workload,
    requestShare: hardShare,
    standardSegmentCostUsd: roundPrecision(
      hardShare * primaryModelCandidate.standardCost.totalCostUsd,
    ),
    options,
    cachingPolicy,
  });

  const easyModel = getModelById(easyModelCandidate.modelId)!;
  const easyPricing = getPricingForModel(easyModel.id)!;
  const easySegmentOpt =
    easyShare > 0
      ? optimizeTrafficSegment({
          model: easyModel,
          pricing: easyPricing,
          workload,
          requestShare: easyShare,
          standardSegmentCostUsd: roundPrecision(
            easyShare * easyModelCandidate.standardCost.totalCostUsd,
          ),
          options,
          cachingPolicy,
        })
      : {
          postCacheAndBatchCostUsd: 0,
          cachingDeltaUsd: 0,
          batchDeltaUsd: 0,
          notes: [],
        };

  notes.push(...hardSegmentOpt.notes, ...easySegmentOpt.notes);

  const promptCachingDeltaUsd = roundPrecision(
    hardSegmentOpt.cachingDeltaUsd + easySegmentOpt.cachingDeltaUsd,
  );
  const batchProcessingDeltaUsd = roundPrecision(
    hardSegmentOpt.batchDeltaUsd + easySegmentOpt.batchDeltaUsd,
  );

  const totalVerifiedSavingsUsd = roundPrecision(
    modelDowngradeDeltaUsd +
      qualityRoutingDeltaUsd +
      promptCachingDeltaUsd +
      batchProcessingDeltaUsd,
  );

  const verifiedOptimizedMonthlyUsd = roundPrecision(
    baselineCost.totalCostUsd - totalVerifiedSavingsUsd,
  );

  const annualVerifiedSavingsUsd = roundPrecision(totalVerifiedSavingsUsd * 12);
  const verifiedSavingsPercent =
    baselineCost.totalCostUsd > 0
      ? roundPrecision(
          (totalVerifiedSavingsUsd / baselineCost.totalCostUsd) * 100,
        )
      : 0;

  // Stage 5: Hypothetical Meterline Discount (applied once to remaining verified spend; strictly separated)
  const meterlineIncrementalSavingsUsd = roundPrecision(
    Math.max(0, verifiedOptimizedMonthlyUsd) * meterlinePolicy.discountFraction,
  );
  const postMeterlineMonthlyUsd = roundPrecision(
    verifiedOptimizedMonthlyUsd - meterlineIncrementalSavingsUsd,
  );
  const combinedMeterlineSavingsUsd = roundPrecision(
    baselineCost.totalCostUsd - postMeterlineMonthlyUsd,
  );

  const recommendedPrimary = routingApplied
    ? easyModelCandidate
    : primaryModelCandidate;

  return {
    workloadId: workload.id,
    workloadName: workload.name,
    taskType: workload.taskType,
    requiredQualityBand: workload.requiredQualityBand,
    baselineStatus: "verified",
    baselineUnavailableReason: null,
    baselineModelId: baselineModel.id,
    baselineModelName: baselineModel.displayName,
    baselineProvider: baselineModel.provider,
    baselineCost,
    recommendationStatus: "available",
    recommendationUnavailableReason: null,
    recommendedPrimaryModelId: recommendedPrimary.modelId,
    recommendedPrimaryModelName: recommendedPrimary.displayName,
    recommendedPrimaryProvider: recommendedPrimary.provider,
    topOptions,
    routing: {
      applied: routingApplied,
      easyModelId: routingApplied ? easyModelCandidate.modelId : null,
      easyModelName: routingApplied ? easyModelCandidate.displayName : null,
      easyTrafficShare: easyShare,
      hardModelId: primaryModelCandidate.modelId,
      hardModelName: primaryModelCandidate.displayName,
      hardTrafficShare: hardShare,
      reason: routingReason,
    },
    leverBreakdown: {
      modelDowngradeDeltaUsd,
      qualityRoutingDeltaUsd,
      promptCachingDeltaUsd,
      batchProcessingDeltaUsd,
      totalVerifiedSavingsUsd,
    },
    verifiedOptimizedMonthlyUsd,
    annualVerifiedSavingsUsd,
    verifiedSavingsPercent,
    meterlineScenario: {
      isHypothetical: true,
      discountFraction: meterlinePolicy.discountFraction,
      postDiscountMonthlyUsd: postMeterlineMonthlyUsd,
      incrementalSavingsUsd: meterlineIncrementalSavingsUsd,
      combinedSavingsVsBaselineUsd: combinedMeterlineSavingsUsd,
      disclaimer: meterlinePolicy.disclaimer,
    },
    warnings,
    notes,
  };
}

export function resolveCtaTier(params: {
  totalBaselineMonthlyUsd: number;
  totalVerifiedMonthlySavingsUsd: number;
}): CtaTier {
  if (params.totalVerifiedMonthlySavingsUsd > 1000) {
    return "meterline_consult";
  }
  if (
    params.totalBaselineMonthlyUsd < 50 ||
    params.totalVerifiedMonthlySavingsUsd <= 0
  ) {
    return "price_alert";
  }
  return "standard";
}

export function evaluatePortfolio(
  workloads: WorkloadItem[],
  options: CostEngineOptions = {},
): PortfolioCostAnalysis {
  const routingPolicy = resolveRoutingPolicy(options.routingPolicy);
  const cachingPolicy = resolveCachingPolicy(options.cachingPolicy);
  const meterlinePolicy = resolveMeterlinePolicy(options.meterlinePolicy);

  const analyses = workloads.map((workload) =>
    evaluateWorkloadCost(workload, options),
  );

  let totalBaselineMonthlyUsd = 0;
  let totalVerifiedOptimizedMonthlyUsd = 0;
  let modelDowngradeDeltaUsd = 0;
  let qualityRoutingDeltaUsd = 0;
  let promptCachingDeltaUsd = 0;
  let batchProcessingDeltaUsd = 0;

  const unavailableWorkloadIds: string[] = [];
  const warnings: string[] = [];
  let calculableWorkloadCount = 0;

  for (const analysis of analyses) {
    if (
      analysis.baselineStatus === "verified" &&
      analysis.baselineCost !== null &&
      analysis.recommendationStatus === "available" &&
      analysis.verifiedOptimizedMonthlyUsd !== null &&
      analysis.leverBreakdown !== null
    ) {
      calculableWorkloadCount += 1;
      totalBaselineMonthlyUsd = roundPrecision(
        totalBaselineMonthlyUsd + analysis.baselineCost.totalCostUsd,
      );
      totalVerifiedOptimizedMonthlyUsd = roundPrecision(
        totalVerifiedOptimizedMonthlyUsd + analysis.verifiedOptimizedMonthlyUsd,
      );
      modelDowngradeDeltaUsd = roundPrecision(
        modelDowngradeDeltaUsd +
          analysis.leverBreakdown.modelDowngradeDeltaUsd,
      );
      qualityRoutingDeltaUsd = roundPrecision(
        qualityRoutingDeltaUsd +
          analysis.leverBreakdown.qualityRoutingDeltaUsd,
      );
      promptCachingDeltaUsd = roundPrecision(
        promptCachingDeltaUsd + analysis.leverBreakdown.promptCachingDeltaUsd,
      );
      batchProcessingDeltaUsd = roundPrecision(
        batchProcessingDeltaUsd +
          analysis.leverBreakdown.batchProcessingDeltaUsd,
      );
    } else {
      unavailableWorkloadIds.push(analysis.workloadId);
      const reason =
        analysis.baselineUnavailableReason ??
        analysis.recommendationUnavailableReason;
      if (reason) {
        warnings.push(`${analysis.workloadName}: ${reason}`);
      }
    }
  }

  const totalVerifiedMonthlySavingsUsd = roundPrecision(
    totalBaselineMonthlyUsd - totalVerifiedOptimizedMonthlyUsd,
  );
  const totalVerifiedAnnualSavingsUsd = roundPrecision(
    totalVerifiedMonthlySavingsUsd * 12,
  );
  const totalVerifiedSavingsPercent =
    totalBaselineMonthlyUsd > 0
      ? roundPrecision(
          (totalVerifiedMonthlySavingsUsd / totalBaselineMonthlyUsd) * 100,
        )
      : 0;

  const meterlineIncrementalSavingsUsd = roundPrecision(
    Math.max(0, totalVerifiedOptimizedMonthlyUsd) *
      meterlinePolicy.discountFraction,
  );
  const postMeterlineMonthlyUsd = roundPrecision(
    totalVerifiedOptimizedMonthlyUsd - meterlineIncrementalSavingsUsd,
  );
  const combinedSavingsVsBaselineUsd = roundPrecision(
    totalBaselineMonthlyUsd - postMeterlineMonthlyUsd,
  );

  const status: PortfolioCostAnalysis["status"] =
    calculableWorkloadCount === 0
      ? "unavailable"
      : unavailableWorkloadIds.length > 0
        ? "partial"
        : "complete";

  return {
    status,
    evaluatedAtDate: options.evaluationDate ?? null,
    workloadCount: workloads.length,
    calculableWorkloadCount,
    unavailableWorkloadIds,
    totalBaselineMonthlyUsd,
    totalVerifiedOptimizedMonthlyUsd,
    totalVerifiedMonthlySavingsUsd,
    totalVerifiedAnnualSavingsUsd,
    totalVerifiedSavingsPercent,
    aggregatedLevers: {
      modelDowngradeDeltaUsd,
      qualityRoutingDeltaUsd,
      promptCachingDeltaUsd,
      batchProcessingDeltaUsd,
      totalVerifiedSavingsUsd: totalVerifiedMonthlySavingsUsd,
    },
    illustrativeMeterline: {
      isHypothetical: true,
      discountFraction: meterlinePolicy.discountFraction,
      postDiscountMonthlyUsd: postMeterlineMonthlyUsd,
      incrementalSavingsUsd: meterlineIncrementalSavingsUsd,
      combinedSavingsVsBaselineUsd,
      disclaimer: meterlinePolicy.disclaimer,
    },
    suggestedCtaTier: resolveCtaTier({
      totalBaselineMonthlyUsd,
      totalVerifiedMonthlySavingsUsd,
    }),
    routingPolicy,
    cachingPolicy,
    workloads: analyses,
    warnings,
  };
}
