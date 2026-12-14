import { describe, expect, it } from "vitest";
import {
  calculateBatchSavings,
  calculateCacheSavings,
  calculateStandardCost,
  checkModelEligibility,
  getCatalogCountsByProvider,
  getCatalogLifecycleCounts,
  getEligibleModelsForTask,
  getModelByApiId,
  getModelById,
  getPricingForModel,
  MODEL_CATALOG,
  MODEL_TIER_PLACEMENTS,
  PRICING_RECORDS,
  PROVIDERS,
  resolveApplicableRate,
  validateCatalog,
  validateCatalogIntegrity,
} from "@/lib/catalog";
import type { PricingRecord, ProviderId } from "@/lib/types/catalog";

describe("ModelMint Model Catalog & Pricing Foundation", () => {
  it("passes full catalog and schema integrity validation", () => {
    const validation = validateCatalog();
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);
  });

  it("represents all six required providers", () => {
    const expectedProviders: ProviderId[] = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "together",
    ];
    expect(Object.keys(PROVIDERS).sort()).toEqual([...expectedProviders].sort());

    const byProvider = getCatalogCountsByProvider();
    for (const provider of expectedProviders) {
      expect(byProvider[provider].total).toBeGreaterThanOrEqual(2);
    }
    // DeepSeek explicitly documents the two-active-model exception
    expect(byProvider.deepseek.active).toBe(2);
    expect(PROVIDERS.deepseek.activeCountExceptionNote).toContain(
      "two-active-model",
    );
  });

  it("matches documented lifecycle counts (16 active + 1 preview + 3 deprecated = 20)", () => {
    const counts = getCatalogLifecycleCounts();
    expect(counts).toEqual({
      active: 16,
      preview: 1,
      deprecated: 3,
      retired: 0,
      total: 20,
    });
  });

  it("enforces unique internal IDs and unique (provider, apiModelId) pairs", () => {
    const modelIds = new Set(MODEL_CATALOG.map((m) => m.id));
    expect(modelIds.size).toBe(MODEL_CATALOG.length);

    const providerApiPairs = new Set(
      MODEL_CATALOG.map((m) => `${m.provider}:${m.apiModelId}`),
    );
    expect(providerApiPairs.size).toBe(MODEL_CATALOG.length);

    expect(getModelByApiId("mistral", "mistral-large-latest")?.id).toBe(
      "mistral-large-4",
    );
    expect(
      getModelByApiId("together", "deepseek-ai/DeepSeek-V4.1-Flash")?.isOpenWeight,
    ).toBe(true);
    expect(
      getModelByApiId("together", "deepseek-ai/DeepSeek-V4.1-Flash")?.licenseName,
    ).toBe("MIT");
  });

  it("keeps null and unverified prices ineligible and never coerces them to zero", () => {
    const llama8b = getModelById("together-llama-3.1-8b-instruct");
    expect(llama8b).toBeDefined();
    expect(llama8b?.verification.standardPricing).toBe("unverified");

    const llamaPricing = getPricingForModel("together-llama-3.1-8b-instruct");
    expect(llamaPricing?.standardRate.inputPer1M).toBeNull();
    expect(llamaPricing?.standardRate.outputPer1M).toBeNull();

    const eligibility = checkModelEligibility("together-llama-3.1-8b-instruct");
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.reasons.join(" ")).toContain("unverified or null");

    const cost = calculateStandardCost(llamaPricing!, {
      inputTokens: 1_000_000,
      outputTokens: 500_000,
    });
    expect(cost.calculable).toBe(false);
    expect(cost.totalCostUsd).toBeNull();
  });

  it("excludes deprecated models unconditionally and preview models by default", () => {
    const geminiDeprecated = checkModelEligibility("google-gemini-2.5-pro", {
      includePreview: true,
    });
    expect(geminiDeprecated.eligible).toBe(false);

    const togetherDeprecated = checkModelEligibility(
      "together-llama-3.3-70b-instruct-turbo",
      { includePreview: true },
    );
    expect(togetherDeprecated.eligible).toBe(false);

    const previewDefault = checkModelEligibility(
      "google-gemini-3.1-pro-preview",
      {
        task: "chat",
        requiredQualityBand: "frontier",
      },
    );
    expect(previewDefault.eligible).toBe(false);

    const previewOptIn = checkModelEligibility(
      "google-gemini-3.1-pro-preview",
      {
        includePreview: true,
        task: "chat",
        requiredQualityBand: "frontier",
      },
    );
    expect(previewOptIn.eligible).toBe(true);
  });

  it("excludes unverified task placements and unknown capabilities", () => {
    // gpt-6-luna is verified for classification_extraction but unverified for code_generation
    expect(
      checkModelEligibility("openai-gpt-6-luna", {
        task: "classification_extraction",
        requiredQualityBand: "standard",
      }).eligible,
    ).toBe(true);

    expect(
      checkModelEligibility("openai-gpt-6-luna", {
        task: "code_generation",
        requiredQualityBand: "basic",
      }).eligible,
    ).toBe(false);

    // Unknown capability must never satisfy a required capability
    expect(
      checkModelEligibility("openai-gpt-6-luna", {
        requiredCapabilities: ["reasoning"],
      }).eligible,
    ).toBe(false);

    // Qwen3.5-9B is active with verified price, but all task benchmarks are unverified
    expect(
      checkModelEligibility("together-qwen3.5-9b", {
        task: "chat",
        requiredQualityBand: "basic",
      }).eligible,
    ).toBe(false);

    const frontierCoders = getEligibleModelsForTask(
      "code_generation",
      "frontier",
    ).map((m) => m.id);
    expect(frontierCoders).toEqual([
      "openai-gpt-6.3-astra",
      "anthropic-claude-opus-5-5",
      "anthropic-claude-sonnet-5-5",
    ]);
  });

  it("resolves context-length tiers, effective date schedules, and Peak/Off-Peak windows", () => {
    const haikuPricing = getPricingForModel("anthropic-claude-haiku-5-5")!;
    const shortCost = calculateStandardCost(haikuPricing, {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      promptTokensPerRequest: 50_000,
    });
    expect(shortCost.totalCostUsd).toBe(0.6); // $0.10 + $0.50

    const longCost = calculateStandardCost(haikuPricing, {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      promptTokensPerRequest: 150_000,
    });
    expect(longCost.totalCostUsd).toBe(3.0); // $0.50 + $2.50

    const geminiFlashPricing = getPricingForModel("google-gemini-3.8-flash")!;
    const introRate = resolveApplicableRate(geminiFlashPricing, {
      evaluationDate: "2026-12-14",
    });
    expect(introRate.inputPer1M).toBe(0.75);
    expect(introRate.outputPer1M).toBe(3.75);

    const std2027Rate = resolveApplicableRate(geminiFlashPricing, {
      evaluationDate: "2027-01-01",
    });
    expect(std2027Rate.inputPer1M).toBe(1.5);
    expect(std2027Rate.outputPer1M).toBe(7.5);

    const deepseekProPricing = getPricingForModel("deepseek-v4-pro")!;
    // Conservative default baseline uses Peak pricing unless Off-Peak is explicitly requested
    expect(
      resolveApplicableRate(deepseekProPricing).inputPer1M,
    ).toBe(1.32);
    expect(
      resolveApplicableRate(deepseekProPricing, { timeWindow: "off_peak" })
        .inputPer1M,
    ).toBe(0.66);
  });

  it("applies regional modifiers explicitly", () => {
    const mistralPricing = getPricingForModel("mistral-large-4")!;
    const regional = resolveApplicableRate(mistralPricing, {
      regionalModifierId: "mistral-eu-us-regional",
    });
    expect(regional.inputPer1M).toBe(0.77); // $0.70 * 1.1
    expect(regional.outputPer1M).toBe(2.31); // $2.10 * 1.1

    const togetherFlash = getPricingForModel("together-deepseek-v4.1-flash")!;
    const usOnly = resolveApplicableRate(togetherFlash, {
      regionalModifierId: "together-us-only",
    });
    expect(usOnly.inputPer1M).toBe(0.375); // $0.30 * 1.25
    expect(usOnly.outputPer1M).toBe(1.5); // $1.20 * 1.25
    expect(usOnly.cachedInputPer1M).toBe(0.0075); // $0.006 * 1.25
  });

  it("calculates cache savings only when cache pricing and constraints are verified", () => {
    const sonnetPricing = getPricingForModel("anthropic-claude-sonnet-5-5")!;

    // Below 512 minimum prefix tokens -> not applicable
    const tooShort = calculateCacheSavings(sonnetPricing, {
      promptTokensPerRequest: 400,
      cachedInputTokens: 1_000_000,
    });
    expect(tooShort.applicable).toBe(false);

    // Valid Anthropic 5m cache write + read savings
    const validCache = calculateCacheSavings(sonnetPricing, {
      promptTokensPerRequest: 2_000,
      cachedInputTokens: 1_000_000,
      cacheWriteTokens: 200_000,
      cacheWriteTtl: "5m",
    });
    expect(validCache.applicable).toBe(true);
    expect(validCache.baselineCachedSliceCostUsd).toBe(2.0);
    expect(validCache.cacheReadCostUsd).toBe(0.1);
    // 5m write rate = $2.50 vs $2.00 std -> $0.50/1M premium * 0.2M = $0.10
    expect(validCache.cacheWritePremiumCostUsd).toBe(0.1);
    expect(validCache.netCacheSavingsUsd).toBe(1.8);

    // Unverified Gemini cache pricing stays non-applicable
    const geminiFlashPricing = getPricingForModel("google-gemini-3.8-flash")!;
    expect(
      calculateCacheSavings(geminiFlashPricing, {
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);

    // Unsupported Mistral Small cache pricing stays non-applicable
    const mistralSmallPricing = getPricingForModel("mistral-small-2603")!;
    expect(
      calculateCacheSavings(mistralSmallPricing, {
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);

    // OpenAI GPT-6.3 Astra standard 12h cache write is unverified (null)
    const astraPricing = getPricingForModel("openai-gpt-6.3-astra")!;
    expect(
      calculateCacheSavings(astraPricing, {
        cachedInputTokens: 1_000_000,
        cacheWriteTokens: 100_000,
        cacheWriteTtl: "12h",
      }).applicable,
    ).toBe(false);
  });

  it("calculates batch savings only when verified batch discounts exist", () => {
    const mistralSmallPricing = getPricingForModel("mistral-small-2603")!;
    const mistralBatch = calculateBatchSavings(mistralSmallPricing, {
      batchInputTokens: 2_000_000,
      batchOutputTokens: 1_000_000,
    });
    expect(mistralBatch.applicable).toBe(true);
    expect(mistralBatch.standardBatchSliceCostUsd).toBe(0.9); // 0.30 + 0.60
    expect(mistralBatch.discountedBatchSliceCostUsd).toBe(0.45); // 0.15 + 0.30
    expect(mistralBatch.batchSavingsUsd).toBe(0.45);

    // Together AI LLM batch runs at standard rate (0% discount) -> no batch savings
    const togetherFlashPricing = getPricingForModel(
      "together-deepseek-v4.1-flash",
    )!;
    const togetherBatch = calculateBatchSavings(togetherFlashPricing, {
      batchInputTokens: 1_000_000,
      batchOutputTokens: 1_000_000,
    });
    expect(togetherBatch.applicable).toBe(false);
    expect(togetherBatch.reason).toContain("0% discount");

    // DeepSeek batch is unsupported
    const deepseekPricing = getPricingForModel("deepseek-flash")!;
    expect(
      calculateBatchSavings(deepseekPricing, {
        batchInputTokens: 1_000_000,
        batchOutputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);
  });

  it("enforces explicit null vs undefined for context-tier cache write rates across all TTLs", () => {
    // Regression A: gpt-6.3-astra long-context (>272K) has explicit cacheWrite30mPer1M: null
    const astraPricing = getPricingForModel("openai-gpt-6.3-astra")!;
    const astraLongCtx = calculateCacheSavings(astraPricing, {
      promptTokensPerRequest: 300_000,
      cachedInputTokens: 1_000_000,
      cacheWriteTokens: 100_000,
      cacheWriteTtl: "30m",
    });
    expect(astraLongCtx.applicable).toBe(false);
    expect(astraLongCtx.reason).toContain("unverified or null");

    //<=272K tier has verified 30m cache write ($10.00)
    const astraStdCtx = calculateCacheSavings(astraPricing, {
      promptTokensPerRequest: 100_000,
      cachedInputTokens: 1_000_000,
      cacheWriteTokens: 100_000,
      cacheWriteTtl: "30m",
    });
    expect(astraStdCtx.applicable).toBe(true);
    expect(astraStdCtx.cacheWritePremiumCostUsd).toBe(0.2); // ($10 - $8) * 0.1M

    // Explicit null vs omitted undefined across 5m, 1h, 30m, 12h on synthetic context tiers
    const ttls = ["5m", "1h", "30m", "12h"] as const;
    for (const ttl of ttls) {
      const explicitNullPricing: PricingRecord = {
        ...PRICING_RECORDS["anthropic/claude-sonnet-5-5"],
        contextTiers: [
          {
            id: "tier-explicit-null",
            label: "Explicit null tier",
            minPromptTokens: 0,
            maxPromptTokens: 50_000,
            inputPer1M: 2.0,
            outputPer1M: 10.0,
            cachedInputPer1M: 0.1,
            cacheWrite5mPer1M: ttl === "5m" ? null : 2.5,
            cacheWrite1hPer1M: ttl === "1h" ? null : 4.0,
            cacheWrite30mPer1M: ttl === "30m" ? null : 3.0,
            cacheWrite12hPer1M: ttl === "12h" ? null : 5.0,
            state: "verified",
          },
        ],
        cache: {
          ...PRICING_RECORDS["anthropic/claude-sonnet-5-5"].cache,
          cacheWrite30mPer1M: 3.0,
          cacheWrite12hPer1M: 5.0,
        },
      };

      expect(
        calculateCacheSavings(explicitNullPricing, {
          promptTokensPerRequest: 10_000,
          cachedInputTokens: 1_000_000,
          cacheWriteTokens: 100_000,
          cacheWriteTtl: ttl,
        }).applicable,
      ).toBe(false);

      const omittedUndefinedPricing: PricingRecord = {
        ...explicitNullPricing,
        contextTiers: [
          {
            id: "tier-undefined-ttl",
            label: "Omitted optional TTL fields",
            minPromptTokens: 0,
            maxPromptTokens: 50_000,
            inputPer1M: 2.0,
            outputPer1M: 10.0,
            cachedInputPer1M: 0.1,
            state: "verified",
          },
        ],
      };

      expect(
        calculateCacheSavings(omittedUndefinedPricing, {
          promptTokensPerRequest: 10_000,
          cachedInputTokens: 1_000_000,
          cacheWriteTokens: 100_000,
          cacheWriteTtl: ttl,
        }).applicable,
      ).toBe(true);
    }
  });

  it("enforces cache minPrefixTokens strictly including when promptTokensPerRequest is missing", () => {
    // Regression B: Anthropic 512-token min & DeepSeek 64-token min
    const sonnetPricing = getPricingForModel("anthropic-claude-sonnet-5-5")!;
    expect(
      calculateCacheSavings(sonnetPricing, {
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);
    expect(
      calculateCacheSavings(sonnetPricing, {
        promptTokensPerRequest: 511,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);
    expect(
      calculateCacheSavings(sonnetPricing, {
        promptTokensPerRequest: 512,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(true);
    expect(
      calculateCacheSavings(sonnetPricing, {
        promptTokensPerRequest: 513,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(true);

    const deepseekPricing = getPricingForModel("deepseek-flash")!;
    expect(
      calculateCacheSavings(deepseekPricing, {
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);
    expect(
      calculateCacheSavings(deepseekPricing, {
        promptTokensPerRequest: 63,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(false);
    expect(
      calculateCacheSavings(deepseekPricing, {
        promptTokensPerRequest: 64,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(true);
    expect(
      calculateCacheSavings(deepseekPricing, {
        promptTokensPerRequest: 65,
        cachedInputTokens: 1_000_000,
      }).applicable,
    ).toBe(true);
  });

  it("requires explicit evaluationDate for effective promotional schedules and checks boundaries", () => {
    // Regression C: gemini-3.8-flash must fail closed when evaluationDate is omitted
    const geminiFlashPricing = getPricingForModel("google-gemini-3.8-flash")!;
    expect(resolveApplicableRate(geminiFlashPricing).pricingAvailable).toBe(false);
    expect(
      calculateStandardCost(geminiFlashPricing, {
        inputTokens: 1_000_000,
        outputTokens: 1_000_000,
      }).calculable,
    ).toBe(false);
    expect(
      resolveApplicableRate(geminiFlashPricing, { evaluationDate: "2026-02-30" })
        .pricingAvailable,
    ).toBe(false);

    // Bounded promotional window: before start, on start, on end, after end, missing date
    const boundedPromoPricing: PricingRecord = {
      ...PRICING_RECORDS["google/gemini-3.8-flash"],
      effectiveSchedules: [
        {
          id: "dec-promo",
          label: "December promo",
          validFrom: "2026-12-01",
          validUntil: "2026-12-31",
          inputPer1M: 0.5,
          outputPer1M: 2.0,
          state: "verified",
        },
        {
          id: "post-promo",
          label: "Standard 2027+",
          validFrom: "2027-01-01",
          validUntil: null,
          inputPer1M: 1.5,
          outputPer1M: 7.5,
          state: "verified",
        },
      ],
    };

    expect(
      resolveApplicableRate(boundedPromoPricing, {
        evaluationDate: "2026-11-30",
      }).pricingAvailable,
    ).toBe(false);
    expect(
      resolveApplicableRate(boundedPromoPricing, {
        evaluationDate: "2026-12-01",
      }).inputPer1M,
    ).toBe(0.5);
    expect(
      resolveApplicableRate(boundedPromoPricing, {
        evaluationDate: "2026-12-31",
      }).inputPer1M,
    ).toBe(0.5);
    expect(
      resolveApplicableRate(boundedPromoPricing, {
        evaluationDate: "2027-01-01",
      }).inputPer1M,
    ).toBe(1.5);
    expect(resolveApplicableRate(boundedPromoPricing).pricingAvailable).toBe(
      false,
    );
  });

  it("fails closed on conflicting schedule + context-tier axes and overlapping matches", () => {
    // Regression D: mixed effectiveSchedules + contextTiers cannot silently overwrite each other
    const dualAxisPricing: PricingRecord = {
      ...PRICING_RECORDS["google/gemini-3.8-flash"],
      contextTiers: PRICING_RECORDS["google/gemini-3.1-pro-preview"].contextTiers,
    };
    const dualResult = resolveApplicableRate(dualAxisPricing, {
      evaluationDate: "2026-12-14",
      promptTokensPerRequest: 250_000,
    });
    expect(dualResult.pricingAvailable).toBe(false);
    expect(dualResult.reason).toContain("multiple conditional rate axes");

    // Overlapping effectiveSchedules
    const overlappingSchedules: PricingRecord = {
      ...PRICING_RECORDS["google/gemini-3.8-flash"],
      effectiveSchedules: [
        ...PRICING_RECORDS["google/gemini-3.8-flash"].effectiveSchedules,
        {
          id: "overlap-dec",
          label: "Conflicting promo",
          validFrom: "2026-12-01",
          validUntil: "2026-12-31",
          inputPer1M: 0.6,
          outputPer1M: 3.0,
          state: "verified",
        },
      ],
    };
    expect(
      resolveApplicableRate(overlappingSchedules, {
        evaluationDate: "2026-12-14",
      }).pricingAvailable,
    ).toBe(false);

    // Overlapping contextTiers
    const overlappingTiers: PricingRecord = {
      ...PRICING_RECORDS["anthropic/claude-haiku-5-5"],
      contextTiers: [
        ...PRICING_RECORDS["anthropic/claude-haiku-5-5"].contextTiers,
        {
          id: "overlapping-tier",
          label: "Overlaps 100K",
          minPromptTokens: 50_000,
          maxPromptTokens: 150_000,
          inputPer1M: 0.25,
          outputPer1M: 1.25,
          cachedInputPer1M: 0.025,
          state: "verified",
        },
      ],
    };
    expect(
      resolveApplicableRate(overlappingTiers, {
        promptTokensPerRequest: 75_000,
      }).pricingAvailable,
    ).toBe(false);
  });

  it("enforces regional modifier verification, single application, and component applicability", () => {
    // Regression E: Mistral standard-only modifier must apply to standard cost and fail closed on batch/cache
    const mistralLarge = getPricingForModel("mistral-large-4")!;
    const mistralBatch = calculateBatchSavings(mistralLarge, {
      batchInputTokens: 1_000_000,
      batchOutputTokens: 1_000_000,
      regionalModifierId: "mistral-eu-us-regional",
    });
    expect(mistralBatch.applicable).toBe(false);
    expect(mistralBatch.reason).toContain("standard and batch");

    const mistralCache = calculateCacheSavings(mistralLarge, {
      cachedInputTokens: 1_000_000,
      regionalModifierId: "mistral-eu-us-regional",
    });
    expect(mistralCache.applicable).toBe(false);
    expect(mistralCache.reason).toContain("standard and cache");

    // Together US-only applies 1.25x once to standard & cache, rejects batch
    const togetherFlash = getPricingForModel("together-deepseek-v4.1-flash")!;
    const togetherCache = calculateCacheSavings(togetherFlash, {
      cachedInputTokens: 1_000_000,
      regionalModifierId: "together-us-only",
    });
    expect(togetherCache.applicable).toBe(true);
    expect(togetherCache.baselineCachedSliceCostUsd).toBe(0.375);
    expect(togetherCache.cacheReadCostUsd).toBe(0.0075);
    expect(togetherCache.netCacheSavingsUsd).toBe(0.3675);

    // Verified standard+batch modifier applies 1.1x once to standard and batch slices consistently
    const batchRegionalPricing: PricingRecord = {
      ...PRICING_RECORDS["mistral/mistral-small-2603"],
      regionalModifiers: [
        {
          id: "verified-std-batch-eu",
          region: "EU Verified Standard+Batch",
          multiplier: 1.1,
          surchargePercent: 10,
          appliesTo: { standard: true, cache: false, batch: true },
          note: "Verified 10% across standard and batch",
          state: "verified",
        },
        {
          id: "unverified-region",
          region: "Unverified Region",
          multiplier: 1.2,
          surchargePercent: 20,
          appliesTo: { standard: true, cache: true, batch: true },
          note: "Unverified test modifier",
          state: "unverified",
        },
        {
          id: "batch-only-mismatch",
          region: "Batch-only mismatched modifier",
          multiplier: 1.15,
          surchargePercent: 15,
          appliesTo: { standard: false, cache: false, batch: true },
          note: "Mismatched component coverage",
          state: "verified",
        },
      ],
    };

    const verifiedBatchReg = calculateBatchSavings(batchRegionalPricing, {
      batchInputTokens: 2_000_000,
      batchOutputTokens: 1_000_000,
      regionalModifierId: "verified-std-batch-eu",
    });
    expect(verifiedBatchReg.applicable).toBe(true);
    expect(verifiedBatchReg.standardBatchSliceCostUsd).toBe(0.99); // 0.90 * 1.1
    expect(verifiedBatchReg.discountedBatchSliceCostUsd).toBe(0.495); // 0.45 * 1.1
    expect(verifiedBatchReg.batchSavingsUsd).toBe(0.495);

    // Unverified modifier fails closed
    expect(
      resolveApplicableRate(batchRegionalPricing, {
        regionalModifierId: "unverified-region",
      }).pricingAvailable,
    ).toBe(false);
    expect(
      calculateBatchSavings(batchRegionalPricing, {
        batchInputTokens: 1_000_000,
        batchOutputTokens: 1_000_000,
        regionalModifierId: "unverified-region",
      }).applicable,
    ).toBe(false);

    // Mismatched batch-only modifier (standard: false) fails closed
    expect(
      calculateBatchSavings(batchRegionalPricing, {
        batchInputTokens: 1_000_000,
        batchOutputTokens: 1_000_000,
        regionalModifierId: "batch-only-mismatch",
      }).applicable,
    ).toBe(false);

    // Unknown/unsupported modifier fails closed
    expect(
      resolveApplicableRate(PRICING_RECORDS["openai/gpt-6-luna"], {
        regionalModifierId: "mistral-eu-us-regional",
      }).pricingAvailable,
    ).toBe(false);
  });

  it("enforces open-weight license consistency and cache/batch verification cross-checks", () => {
    // Regression F: Qwen open-weight metadata does not claim true without verified license
    const qwen = getModelById("together-qwen3.5-9b");
    expect(qwen?.isOpenWeight).toBe("unverified");
    expect(qwen?.licenseState).toBe("unverified");

    const v41Together = getPricingForModel("together-deepseek-v4.1-flash");
    expect(v41Together?.conditions.join(" ")).not.toContain("$0.24");
    expect(v41Together?.conditions.join(" ")).not.toContain("$2.40");

    // Cross-check failure when verification.cachePricing mismatches pricing.cache.state
    const mismatchedCacheAndLicense = validateCatalogIntegrity({
      providers: PROVIDERS,
      pricingRecords: PRICING_RECORDS,
      models: MODEL_CATALOG.map((model) => {
        if (model.id === "together-qwen3.5-9b") {
          return {
            ...model,
            isOpenWeight: true, // forbidden while licenseState === "unverified"
          };
        }
        if (model.id === "openai-gpt-6-luna") {
          return {
            ...model,
            verification: {
              ...model.verification,
              cachePricing: "unverified", // mismatches pricing.cache.state === "verified"
              batchPricing: "unavailable", // mismatches pricing.batch.state === "verified"
            },
          };
        }
        return model;
      }),
      tierPlacements: MODEL_TIER_PLACEMENTS,
    });

    expect(mismatchedCacheAndLicense.valid).toBe(false);
    expect(mismatchedCacheAndLicense.errors.join("\n")).toContain(
      "isOpenWeight cannot be true",
    );
    expect(mismatchedCacheAndLicense.errors.join("\n")).toContain(
      "cachePricing state mismatches",
    );
    expect(mismatchedCacheAndLicense.errors.join("\n")).toContain(
      "batchPricing state mismatches",
    );
  });

  it("rejects malformed catalog records, negative prices, invalid URLs, and bad references", () => {
    const badPricingRecord: PricingRecord = {
      ...PRICING_RECORDS["openai/gpt-6-luna"],
      standardRate: { inputPer1M: -0.5, outputPer1M: 0.5 },
      sources: [
        {
          label: "Bad URL",
          url: "not-a-valid-url",
          checkedAt: "2026-12-14",
        },
      ],
    };

    const brokenResult = validateCatalogIntegrity({
      providers: PROVIDERS,
      pricingRecords: {
        ...PRICING_RECORDS,
        "openai/gpt-6-luna": badPricingRecord,
      },
      models: [
        ...MODEL_CATALOG,
        {
          ...MODEL_CATALOG[0],
          id: MODEL_CATALOG[0].id, // duplicate id
          pricingId: "missing/pricing-id", // dangling ref
        },
      ],
      tierPlacements: [
        ...MODEL_TIER_PLACEMENTS.filter(
          (p) => p.id !== "code_generation:openai-gpt-6-luna",
        ),
        {
          id: "code_generation:openai-gpt-6-luna",
          task: "code_generation",
          modelId: "openai-gpt-6-luna",
          assignedBand: "unverified",
          benchmarkState: "unverified",
          eligibleForRecommendation: true, // forbidden!
          evidenceSource: null,
          evidenceDateOrVersion: null,
          justification: "Invalid eligibility test",
          limitations: "None",
          confidence: "none",
        },
      ],
    });

    expect(brokenResult.valid).toBe(false);
    expect(brokenResult.errors.length).toBeGreaterThanOrEqual(3);
  });
});
