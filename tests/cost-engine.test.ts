import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROUTING_POLICY,
  evaluatePortfolio,
  evaluateWorkloadCost,
} from "@/lib/engine";
import { createDefaultWorkloadItem } from "@/lib/workload/validation";
import type { WorkloadItem } from "@/lib/types/workload";

const EVAL_DATE_2026 = "2026-12-14";

describe("Day 3 Phase 5 — Deterministic Cost Engine", () => {
  it("calculates baseline input, output, and total monthly costs accurately", () => {
    const workload: WorkloadItem = {
      id: "wl-base",
      name: "Astra Support Bot",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra", // $8.00 / 1M in, $40.00 / 1M out (<=272K)
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 2_000, // 200M tokens -> $1,600
      avgOutputTokensPerRequest: 500, // 50M tokens -> $2,000
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const result = evaluateWorkloadCost(workload, {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(result.baselineStatus).toBe("verified");
    expect(result.baselineCost).toEqual({
      inputCostUsd: 1600,
      outputCostUsd: 2000,
      totalCostUsd: 3600,
    });
    expect(result.topOptions).toHaveLength(2); // claude-opus-5-5 & gpt-6.3-astra (preview gemini-3.1-pro excluded)
    expect(result.topOptions[0].modelId).toBe("anthropic-claude-opus-5-5");
    expect(result.topOptions[0].estimatedMonthlyUsd).toBe(1800); // $4*200 + $20*50
  });

  it("fails closed when baseline pricing is null/unverified or invalid", () => {
    const unpricedWorkload: WorkloadItem = {
      ...createDefaultWorkloadItem(1, "wl-null"),
      provider: "together",
      modelId: "together-llama-3.1-8b-instruct",
    };

    const result = evaluateWorkloadCost(unpricedWorkload, {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(result.baselineStatus).toBe("unavailable");
    expect(result.baselineCost).toBeNull();
    expect(result.verifiedOptimizedMonthlyUsd).toBeNull();
    expect(result.recommendationStatus).toBe("unavailable");
    expect(result.baselineUnavailableReason).toContain("unverified");
  });

  it("enforces quality floor and computes honest negative savings when an upgrade is required", () => {
    // Baseline uses Gemini 3.5 Flash-Lite (basic on chat: $0.30 / $2.50),
    // but workload requires "frontier" quality -> must upgrade!
    const underProvisioned: WorkloadItem = {
      id: "wl-upgrade",
      name: "Critical Legal Chat",
      provider: "google",
      modelId: "google-gemini-3.5-flash-lite",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 1_000, // 100M -> $30 baseline
      avgOutputTokensPerRequest: 500, // 50M -> $125 baseline (total $155)
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const result = evaluateWorkloadCost(underProvisioned, {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(result.baselineStatus).toBe("verified");
    expect(result.baselineCost?.totalCostUsd).toBe(155);
    expect(result.recommendationStatus).toBe("available");
    // Only claude-opus-5-5 ($4*100 + $20*50 = $1,400) and gpt-6.3-astra are frontier GA models
    expect(result.recommendedPrimaryModelId).toBe("anthropic-claude-opus-5-5");
    expect(result.leverBreakdown?.modelDowngradeDeltaUsd).toBe(-1245); // 155 - 1400
    expect(result.verifiedOptimizedMonthlyUsd).toBe(1400);
    expect(result.leverBreakdown?.totalVerifiedSavingsUsd).toBeLessThan(0);

    // Every top option must strictly satisfy >= "frontier" and never use preview/deprecated
    for (const option of result.topOptions) {
      expect(option.qualityBand).toBe("frontier");
      expect(option.modelId).not.toBe("google-gemini-3.1-pro-preview");
    }
  });

  it("excludes candidates whose context window or max output limit cannot fit the workload", () => {
    // 400K avg input exceeds Mistral Small 4 (262K) and Ministral 8B (262K)
    const longContextRag: WorkloadItem = {
      id: "wl-long-ctx",
      name: "Large Corpus RAG",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 1_000,
      avgInputTokensPerRequest: 400_000,
      avgOutputTokensPerRequest: 2_000,
      taskType: "rag_qa",
      requiredQualityBand: "basic",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const resLongInput = evaluateWorkloadCost(longContextRag, {
      evaluationDate: EVAL_DATE_2026,
    });
    const optionIds = resLongInput.topOptions.map((o) => o.modelId);
    expect(optionIds).not.toContain("mistral-small-2603");
    expect(optionIds).not.toContain("mistral-ministral-8b-2512");

    // 100K in + 200K out (= 300K total) excludes OpenAI/Anthropic (128K out), Gemini (65K out), and Mistral 262K ctx models;
    // verified 1M/384K-capable models remain eligible while documented 128K/65K caps are strictly blocked.
    const massiveOutput: WorkloadItem = {
      id: "wl-massive-out",
      name: "Book Draft Generator",
      provider: "openai",
      modelId: "openai-gpt-6.2-sol",
      monthlyRequests: 100,
      avgInputTokensPerRequest: 100_000,
      avgOutputTokensPerRequest: 200_000,
      taskType: "summarization",
      requiredQualityBand: "standard",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const resMassiveOut = evaluateWorkloadCost(massiveOutput, {
      evaluationDate: EVAL_DATE_2026,
    });
    expect(resMassiveOut.recommendationStatus).toBe("available");
    const massiveOutIds = resMassiveOut.topOptions.map((o) => o.modelId);
    expect(massiveOutIds).not.toContain("openai-gpt-6.2-sol");
    expect(massiveOutIds).not.toContain("anthropic-claude-haiku-5-5");
    expect(massiveOutIds).not.toContain("google-gemini-3.5-flash-lite");
    expect(massiveOutIds).not.toContain("mistral-small-2603");
    expect(massiveOutIds).toEqual([
      "deepseek-flash",
      "together-deepseek-v4.1-flash",
      "mistral-large-4",
    ]);
  });

  it("applies caching only with verified rates and sufficient prefix token length", () => {
    // Claude Opus 5.5 has minPrefixTokens = 512.
    // With 1,000 input tokens and 40% repeated prefix -> 400 prefix tokens (< 512) -> skipped!
    const shortPrefix: WorkloadItem = {
      id: "wl-short-prefix",
      name: "Frontier Opus Short Prefix",
      provider: "anthropic",
      modelId: "anthropic-claude-opus-5-5",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 1_000,
      avgOutputTokensPerRequest: 200,
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 40, // 400 tokens/req < 512 min prefix
      batchEligiblePercent: 0,
    };

    const shortRes = evaluateWorkloadCost(shortPrefix, {
      evaluationDate: EVAL_DATE_2026,
    });
    expect(shortRes.leverBreakdown?.promptCachingDeltaUsd).toBe(0);

    // Increase repeatedPrefixPercent to 60% -> 600 prefix tokens (>= 512) -> verified caching applies!
    const longPrefix: WorkloadItem = {
      ...shortPrefix,
      id: "wl-long-prefix",
      repeatedPrefixPercent: 60, // 600 tokens/req >= 512
    };

    const longRes = evaluateWorkloadCost(longPrefix, {
      evaluationDate: EVAL_DATE_2026,
    });
    // Baseline input = 100M * $4 = $400; output = 20M * $20 = $400 (total $800).
    // 60M prefix tokens -> 85% reads (51M) save ($4.00 - $0.20) = $3.80/1M -> $193.80;
    // 15% writes (9M) on 5m TTL ($5.00 vs $4.00) pay $1.00/1M extra = $9.00.
    // Net cache savings = $193.80 - $9.00 = $184.80!
    expect(longRes.baselineCost?.totalCostUsd).toBe(800);
    expect(longRes.leverBreakdown?.promptCachingDeltaUsd).toBe(184.8);
    expect(longRes.verifiedOptimizedMonthlyUsd).toBe(615.2);
  });

  it("applies batch discounts strictly to 24h-eligible traffic and rejects unsupported providers", () => {
    const batchableAnthropic: WorkloadItem = {
      id: "wl-batch",
      name: "Opus Batch Extraction",
      provider: "anthropic",
      modelId: "anthropic-claude-opus-5-5", // $4/$20, 50% batch discount
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 1_000, // 100M -> $400
      avgOutputTokensPerRequest: 200, // 20M -> $400 (total $800)
      taskType: "classification_extraction",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 40, // 40% * 50% = 20% effective reduction -> $160 savings
    };

    const opusBatchRes = evaluateWorkloadCost(batchableAnthropic, {
      evaluationDate: EVAL_DATE_2026,
    });
    expect(opusBatchRes.leverBreakdown?.batchProcessingDeltaUsd).toBe(160);
    expect(opusBatchRes.verifiedOptimizedMonthlyUsd).toBe(640);

    // Off-Peak DeepSeek V4 Pro ($0.66/$1.98) beats Mistral Large 4 ($0.70/$2.10) on chat + high,
    // and DeepSeek has NO Batch API -> batchProcessingDeltaUsd must stay $0!
    const deepseekBatchAttempt: WorkloadItem = {
      id: "wl-ds-no-batch",
      name: "DeepSeek Output Heavy",
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      monthlyRequests: 100,
      avgInputTokensPerRequest: 100_000,
      avgOutputTokensPerRequest: 200_000, // excludes 128K/65K output models
      taskType: "chat",
      requiredQualityBand: "high",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 90,
    };

    const dsRes = evaluateWorkloadCost(deepseekBatchAttempt, {
      evaluationDate: EVAL_DATE_2026,
      timeWindow: "off_peak",
    });
    expect(dsRes.recommendedPrimaryModelId).toBe("deepseek-v4-pro");
    expect(dsRes.leverBreakdown?.batchProcessingDeltaUsd).toBe(0);
  });

  it("computes conservative quality-aware routing splits without double counting across levers", () => {
    // Baseline: gpt-6.3-astra ($8/$40, frontier) for a "high"-band code_generation task.
    // On "high" code_generation:
    // - Hard slice (frontier): claude-sonnet-5-5 ($2/$10)
    // - Easy slice (high): mistral-large-4 ($0.70/$2.10)
    const codingWorkload: WorkloadItem = {
      id: "wl-routing-combo",
      name: "PR Code Review",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 2_000, // 200M
      avgOutputTokensPerRequest: 500, // 50M
      taskType: "code_generation",
      requiredQualityBand: "high",
      repeatedPrefixPercent: 50, // 1,000 prefix tokens/req (>= 512 on Sonnet, undocumented write on Mistral)
      batchEligiblePercent: 40,
    };

    const defaultSplit = evaluateWorkloadCost(codingWorkload, {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(defaultSplit.routing.applied).toBe(true);
    expect(defaultSplit.routing.easyTrafficShare).toBe(
      DEFAULT_ROUTING_POLICY.easyTrafficShare,
    );
    expect(defaultSplit.routing.hardModelId).toBe("anthropic-claude-sonnet-5-5");
    expect(defaultSplit.routing.easyModelId).toBe("mistral-large-4");

    const levers = defaultSplit.leverBreakdown!;
    expect(levers.modelDowngradeDeltaUsd).toBeGreaterThan(0);
    expect(levers.qualityRoutingDeltaUsd).toBeGreaterThan(0);
    expect(levers.promptCachingDeltaUsd).toBeGreaterThan(0);
    expect(levers.batchProcessingDeltaUsd).toBeGreaterThan(0);

    // Strict accounting invariant: baseline - optimized === sum of all 4 levers
    const sumLevers =
      levers.modelDowngradeDeltaUsd +
      levers.qualityRoutingDeltaUsd +
      levers.promptCachingDeltaUsd +
      levers.batchProcessingDeltaUsd;
    expect(
      Number(
        (
          defaultSplit.baselineCost!.totalCostUsd -
          defaultSplit.verifiedOptimizedMonthlyUsd!
        ).toFixed(8),
      ),
    ).toBe(Number(sumLevers.toFixed(8)));

    // Routing disabled -> Stage 1 downgrades 100% directly to cheapest high model; routingDelta === 0
    const noRouting = evaluateWorkloadCost(codingWorkload, {
      evaluationDate: EVAL_DATE_2026,
      routingPolicy: { enabled: false },
    });
    expect(noRouting.routing.applied).toBe(false);
    expect(noRouting.leverBreakdown?.qualityRoutingDeltaUsd).toBe(0);
    expect(noRouting.recommendedPrimaryModelId).toBe("mistral-large-4");

    // Verify no double counting on stackable OpenAI Luna when BOTH prefix caching (80%) and batch (100%) apply:
    const fullStackOpenAI: WorkloadItem = {
      id: "wl-openai-stack",
      name: "Luna Stack Check",
      provider: "openai",
      modelId: "openai-gpt-6-luna", // $0.10 / $0.50, cache read $0.01, batch read $0.005, batch 50%
      monthlyRequests: 1_000_000,
      avgInputTokensPerRequest: 1_000, // 1,000M in -> $100
      avgOutputTokensPerRequest: 200, // 200M out -> $100 (total $200)
      taskType: "classification_extraction",
      requiredQualityBand: "standard",
      repeatedPrefixPercent: 80, // 800M prefix -> 680M reads (save $0.09/1M), 120M writes
      batchEligiblePercent: 100, // all uncached + output discounted 50% + cached reads drop $0.01 -> $0.005!
    };

    const stackRes = evaluateWorkloadCost(fullStackOpenAI, {
      evaluationDate: EVAL_DATE_2026,
      cachingPolicy: { preferredWriteTtl: "30m", warmHitShareOfPrefix: 0.85 },
    });
    const stackSum =
      stackRes.leverBreakdown!.modelDowngradeDeltaUsd +
      stackRes.leverBreakdown!.qualityRoutingDeltaUsd +
      stackRes.leverBreakdown!.promptCachingDeltaUsd +
      stackRes.leverBreakdown!.batchProcessingDeltaUsd;
    expect(stackRes.verifiedOptimizedMonthlyUsd).toBeGreaterThan(0);
    expect(
      Number((200 - stackRes.verifiedOptimizedMonthlyUsd!).toFixed(8)),
    ).toBe(Number(stackSum.toFixed(8)));
  });

  it("aggregates multi-workload portfolios and separates hypothetical 20% Meterline discount", () => {
    const w1: WorkloadItem = {
      id: "w1",
      name: "Workload One",
      provider: "anthropic",
      modelId: "anthropic-claude-opus-5-5",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 1_000,
      avgOutputTokensPerRequest: 200,
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 50,
    };

    const w2: WorkloadItem = {
      id: "w2",
      name: "Workload Two",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 2_000,
      avgOutputTokensPerRequest: 500,
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const portfolio = evaluatePortfolio([w1, w2], {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(portfolio.status).toBe("complete");
    expect(portfolio.calculableWorkloadCount).toBe(2);
    expect(portfolio.totalBaselineMonthlyUsd).toBe(4400); // 800 + 3600
    // w1 optimized: Opus with 50% batch -> $600; w2 optimized: Opus -> $1800; total = $2400
    expect(portfolio.totalVerifiedOptimizedMonthlyUsd).toBe(2400);
    expect(portfolio.totalVerifiedMonthlySavingsUsd).toBe(2000);
    expect(portfolio.totalVerifiedAnnualSavingsUsd).toBe(24_000);

    // Meterline 20% applied strictly ONCE on $2,400 verified optimized spend -> $480 incremental
    expect(portfolio.illustrativeMeterline.isHypothetical).toBe(true);
    expect(portfolio.illustrativeMeterline.incrementalSavingsUsd).toBe(480);
    expect(portfolio.illustrativeMeterline.postDiscountMonthlyUsd).toBe(1920);
    expect(
      portfolio.illustrativeMeterline.combinedSavingsVsBaselineUsd,
    ).toBe(2480);
    expect(portfolio.suggestedCtaTier).toBe("meterline_consult");
  });

  it("enforces explicit evaluationDate on scheduled models and protects Astra >272K safeguards", () => {
    const geminiFlashBaseline: WorkloadItem = {
      id: "wl-gemini-schedule",
      name: "Gemini 3.8 Flash Workload",
      provider: "google",
      modelId: "google-gemini-3.8-flash",
      monthlyRequests: 10_000,
      avgInputTokensPerRequest: 1_000,
      avgOutputTokensPerRequest: 500,
      taskType: "chat",
      requiredQualityBand: "high",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    // Omitting evaluationDate must fail closed on baseline
    const missingDate = evaluateWorkloadCost(geminiFlashBaseline);
    expect(missingDate.baselineStatus).toBe("unavailable");
    expect(missingDate.baselineUnavailableReason).toContain("evaluationDate");

    // Promotional date 2026-12-14 -> $0.75/1M in (10M = $7.50) + $3.75/1M out (5M = $18.75) = $26.25
    const promo2026 = evaluateWorkloadCost(geminiFlashBaseline, {
      evaluationDate: "2026-12-14",
    });
    expect(promo2026.baselineCost?.totalCostUsd).toBe(26.25);

    // Standard date 2027-01-01 -> $1.50/1M in ($15.00) + $7.50/1M out ($37.50) = $52.50
    const std2027 = evaluateWorkloadCost(geminiFlashBaseline, {
      evaluationDate: "2027-01-01",
    });
    expect(std2027.baselineCost?.totalCostUsd).toBe(52.5);

    // Astra >272K long-context safeguard: standard escalates to $16/$60, batch & 30m cache fail closed (null)
    const astraLong: WorkloadItem = {
      id: "wl-astra-long",
      name: "Astra Ultra-Long Frontier Chat",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 100,
      avgInputTokensPerRequest: 300_000, // 30M in
      avgOutputTokensPerRequest: 10_000, // 1M out
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 50,
      batchEligiblePercent: 50,
    };
    const longRes = evaluateWorkloadCost(astraLong, {
      evaluationDate: EVAL_DATE_2026,
    });
    // Baseline Astra >272K: $16 * 30 + $60 * 1 = $540
    expect(longRes.baselineCost?.totalCostUsd).toBe(540);
    expect(longRes.recommendedPrimaryModelId).toBe("anthropic-claude-opus-5-5");
  });

  it("returns explicit unavailable recommendation when no eligible catalog model exists", () => {
    // 1.5M tokens/request exceeds all models in catalog (max ~1.05M)
    const impossibleContext: WorkloadItem = {
      id: "wl-impossible",
      name: "Exceeds All Context Limits",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 10,
      avgInputTokensPerRequest: 1_500_000,
      avgOutputTokensPerRequest: 1_000,
      taskType: "chat",
      requiredQualityBand: "basic",
      repeatedPrefixPercent: 0,
      batchEligiblePercent: 0,
    };

    const result = evaluateWorkloadCost(impossibleContext, {
      evaluationDate: EVAL_DATE_2026,
    });

    expect(result.baselineStatus).toBe("verified"); // baseline rate itself is calculable (>272K tier)
    expect(result.recommendationStatus).toBe("unavailable");
    expect(result.topOptions).toEqual([]);
    expect(result.verifiedOptimizedMonthlyUsd).toBeNull();
    expect(result.recommendationUnavailableReason).toContain("No active");
  });

  it("handles audit edge cases: explicit unverified TTL, zero-volume workloads, configurable cache hit share, and fractional reconciliation", () => {
    // 1. Explicit 12h TTL requested on gpt-6.3-astra (whose standard 12h write is null) must fail closed
    const astraFrontier: WorkloadItem = {
      id: "wl-astra-12h",
      name: "Astra Explicit 12h Write Check",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 100_000,
      avgInputTokensPerRequest: 2_000,
      avgOutputTokensPerRequest: 500,
      taskType: "chat",
      requiredQualityBand: "frontier",
      repeatedPrefixPercent: 50,
      batchEligiblePercent: 0,
    };

    const astraExplicit12h = evaluateWorkloadCost(astraFrontier, {
      evaluationDate: EVAL_DATE_2026,
      routingPolicy: { enabled: false },
      cachingPolicy: { preferredWriteTtl: "12h" },
    });
    // Optimal frontier GA model is claude-opus-5-5 (1h verified, 12h does not exist on Anthropic -> null -> fail closed)
    expect(astraExplicit12h.leverBreakdown?.promptCachingDeltaUsd).toBe(0);
    expect(astraExplicit12h.notes.join(" ")).toContain("Prompt caching skipped");

    // 2. Zero-volume workload fails closed as unavailable rather than computing fake savings
    const zeroVolume: WorkloadItem = {
      ...astraFrontier,
      id: "wl-zero",
      monthlyRequests: 0,
    };
    const zeroRes = evaluateWorkloadCost(zeroVolume, {
      evaluationDate: EVAL_DATE_2026,
    });
    expect(zeroRes.baselineStatus).toBe("unavailable");
    expect(zeroRes.verifiedOptimizedMonthlyUsd).toBeNull();

    // 3. Configurable warmHitShareOfPrefix scales cache savings honestly and surfaces assumptionSource
    const opusDefault = evaluateWorkloadCost(
      { ...astraFrontier, provider: "anthropic", modelId: "anthropic-claude-opus-5-5" },
      { evaluationDate: EVAL_DATE_2026, cachingPolicy: { warmHitShareOfPrefix: 0.85 } },
    );
    const opusConservative = evaluateWorkloadCost(
      { ...astraFrontier, provider: "anthropic", modelId: "anthropic-claude-opus-5-5" },
      { evaluationDate: EVAL_DATE_2026, cachingPolicy: { warmHitShareOfPrefix: 0.5 } },
    );
    expect(opusConservative.leverBreakdown!.promptCachingDeltaUsd).toBeLessThan(
      opusDefault.leverBreakdown!.promptCachingDeltaUsd,
    );

    // 4. Fractional volume & mixed-status ("partial") portfolio accounting invariant
    const messyWorkload: WorkloadItem = {
      id: "wl-messy",
      name: "Non-Round Multi-Lever Workload",
      provider: "openai",
      modelId: "openai-gpt-6.3-astra",
      monthlyRequests: 123_457,
      avgInputTokensPerRequest: 1_337,
      avgOutputTokensPerRequest: 289,
      taskType: "code_generation",
      requiredQualityBand: "high",
      repeatedPrefixPercent: 37,
      batchEligiblePercent: 43,
    };
    const messyRes = evaluateWorkloadCost(messyWorkload, {
      evaluationDate: EVAL_DATE_2026,
    });
    const levers = messyRes.leverBreakdown!;
    const reconciledDiff = Number(
      (
        messyRes.baselineCost!.totalCostUsd -
        messyRes.verifiedOptimizedMonthlyUsd!
      ).toFixed(8),
    );
    const sumLevers = Number(
      (
        levers.modelDowngradeDeltaUsd +
        levers.qualityRoutingDeltaUsd +
        levers.promptCachingDeltaUsd +
        levers.batchProcessingDeltaUsd
      ).toFixed(8),
    );
    expect(reconciledDiff).toBe(sumLevers);

    const partialPortfolio = evaluatePortfolio([messyWorkload, zeroVolume], {
      evaluationDate: EVAL_DATE_2026,
    });
    expect(partialPortfolio.status).toBe("partial");
    expect(partialPortfolio.calculableWorkloadCount).toBe(1);
    expect(partialPortfolio.unavailableWorkloadIds).toEqual(["wl-zero"]);
    expect(partialPortfolio.cachingPolicy.assumptionSource).toContain(
      "85% warm cache hits",
    );
  });
});
