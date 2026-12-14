# ModelMint — Deterministic Cost Engine Architecture (`Day 3, Phase 5`)

This document specifies the deterministic cost calculation, quality-gated model recommendation, multi-lever optimization pipeline, and double-counting safeguards implemented in [costEngine.ts](src/lib/engine/costEngine.ts).

---

## 1. Core Architectural Guarantees

1. **Zero LLM Math**: All baseline calculations, candidate filtering, optimization deltas, and portfolio totals execute exclusively in deterministic TypeScript using [src/lib/catalog/](src/lib/catalog/index.ts).
2. **Single Source of Pricing Truth**: All rates, context thresholds, effective-date schedules, cache read/write rates, batch discounts, and regional modifiers are resolved directly through `calculateStandardCost`, `calculateCacheSavings`, `calculateBatchSavings`, and `resolveApplicableRate`.
3. **Fail-Closed Null Safety**: Missing or unverified pricing (`null`), unverified task benchmarks, missing `evaluationDate` on date-scheduled models, or missing cache prefix lengths fail closed rather than defaulting to `$0.00`.
4. **Strict Separation of Verified vs. Hypothetical Savings**: Verified provider savings (`modelDowngrade`, `qualityRouting`, `promptCaching`, `batchProcessing`) are computed independently from the hypothetical 20% Meterline committed-capacity illustrative scenario.

---

## 2. Calculation Formulas

For a valid workload item $w$ with monthly requests $R$, average input tokens $T_{\text{in}}$, and average output tokens $T_{\text{out}}$:

$$\text{MonthlyInputTokens} = R \cdot T_{\text{in}}, \qquad \text{MonthlyOutputTokens} = R \cdot T_{\text{out}}$$

$$\text{StandardCost}(M) = \frac{\text{MonthlyInputTokens}}{1{,}000{,}000} \cdot r_{\text{in}}(M) + \frac{\text{MonthlyOutputTokens}}{1{,}000{,}000} \cdot r_{\text{out}}(M)$$

where $r_{\text{in}}(M)$ and $r_{\text{out}}(M)$ are resolved via `resolveApplicableRate(pricing, options)`:
- **Effective Date Schedules** (e.g., `gemini-3.8-flash` promo through `2026-12-31` vs `2027-01-01` standard): **requires** explicit `options.evaluationDate` (`YYYY-MM-DD`). Never guesses the system date.
- **Context Thresholds** (e.g., `claude-haiku-5-5` `>100K`, `gemini-3.1-pro-preview` `>200K`, `gpt-6.3-astra` `>272K`): evaluated using $T_{\text{in}}$ per request.
- **Time Windows** (DeepSeek Peak vs Off-Peak): defaults conservatively to **Peak** UTC pricing unless `options.timeWindow === "off_peak"` is explicitly supplied.
- **Regional Modifiers**: verified modifiers apply once to components explicitly enabled by `appliesTo: { standard, cache, batch }`.

---

## 3. Model Eligibility & Quality-Floor Rules

Candidate models $M \in \text{MODEL\_CATALOG}$ are filtered strictly by `checkModelEligibility` plus runtime workload bounds:

1. **Lifecycle**: Must be `active` for new recommendations (`preview`, `deprecated`, and `retired` models are excluded; deprecated and preview models remain valid baselines *only* when their standard rate is `"verified"`).
2. **Pricing Verification**: `verification.standardPricing === "verified"` and non-null rates.
3. **Capability & Task Benchmark**: The required task capability (`chat`, `coding`, `classificationExtraction`, `summarization`, `ragQa`, `agenticToolUse`) must be explicitly `"supported"` (never `"unknown"`), and `MODEL_TIER_PLACEMENTS` for `(taskType, M)` must have `benchmarkState === "verified"` and `eligibleForRecommendation === true`.
4. **Quality Floor**: `band(M) >= workload.requiredQualityBand` (`basic < standard < high < frontier`).
5. **Context & Output Limits**: `avgInputTokensPerRequest + avgOutputTokensPerRequest <= M.contextWindowTokens` and, when `maxOutputTokens` is documented, `avgOutputTokensPerRequest <= M.maxOutputTokens`.
6. **Top-3 Ordering**: Eligible candidates are sorted deterministically by `(standardCost ASC, displayName ASC, modelId ASC)`. If **0** eligible candidates remain, `recommendationStatus` is `"unavailable"` with an explicit reason.
7. **Upgrades & Negative Savings**: If the user's current baseline violates the quality floor, context window, or benchmark verification, traffic moves to the lowest-cost eligible model. If that replacement costs more than the baseline, `modelDowngradeDeltaUsd` preserves the exact **negative savings** amount honestly.

---

## 4. Sequential Optimization Order & Double-Counting Prevention

The engine evaluates optimization levers in four strictly partitioned sequential stages, followed by the separate Meterline scenario:

$$\text{BaselineCost} - \text{VerifiedOptimizedCost} \equiv \Delta_{\text{downgrade}} + \Delta_{\text{routing}} + \Delta_{\text{cache}} + \Delta_{\text{batch}}$$

### Stage 1 — Model Downgrade ($\Delta_{\text{downgrade}}$)
- Moves `100%` of requests from baseline $B$ to a verified primary target $M_{\text{hard}}$ (`Cost_0 -> Cost_1`).
- When routing split is inactive or impossible, $M_{\text{hard}} = M_{\text{cheapest}}$.
- When conservative quality routing applies, $M_{\text{hard}}$ is the cheapest active eligible model preserving $\text{band}(B)$ for complex queries.

### Stage 2 — Quality-Aware Routing ($\Delta_{\text{routing}}$)
- **Routing Policy (`DEFAULT_ROUTING_POLICY`)**:
  - `enabled: true`
  - `easyTrafficShare: 0.60` (`60%` easy / `40%` hard default assumption, explicitly labeled as an unmeasured assumption and configurable per call)
- Only activates when `enabled === true`, $0 < r < 1$, baseline $B$ is eligible and strictly higher-band than $M_{\text{cheapest}}$, and an active higher-tier $M_{\text{hard}} \ne M_{\text{cheapest}}$ is chosen for the hard `(1 - r)` fraction.
- Routes $r \cdot R$ requests from $M_{\text{hard}}$ to $M_{\text{cheapest}}$ (both still strictly satisfy `requiredQualityBand`), keeping $(1 - r) \cdot R$ requests on $M_{\text{hard}}$.
- Because $r + (1 - r) = 1$, **no request is ever counted twice across downgrade and routing**.

### Stage 3 — Prompt Caching ($\Delta_{\text{cache}}$)
Applied independently to each traffic segment $(M, \text{share})$:
- Computes per-request prefix length: $\lfloor T_{\text{in}} \cdot (\text{repeatedPrefixPercent} / 100) \rfloor$.
- Passes both `promptTokensPerRequest` (for context tier selection) and `prefixTokensPerRequest` (enforcing `minPrefixTokens`, e.g., `512` on Anthropic, `64` on DeepSeek) to `calculateCacheSavings`.
- **Caching Policy (`DEFAULT_CACHING_POLICY`)**: assumes `warmHitShareOfPrefix = 0.85` (`85%` warm reads, `15%` cache writes unless `automaticKvCache: true` where write fee is `$0`). This `85%` figure is explicitly labeled in `assumptionSource` as an **unmeasured, configurable heuristic** (not a guarantee from `repeatedPrefixPercent`), because actual hit rates vary with concurrency and cache TTL window (for example, sparse traffic or 24h async batch execution can fall below `85%` on `5m`/`30m` TTLs). Explicit caller `preferredWriteTtl` selections fail closed if unverified on a target model rather than silently falling back to a shorter TTL.
- Fails closed whenever cache pricing, minimum prefix length, or separate write TTL rate is `null`/unverified (e.g., Gemini per-model cache rates, Mistral Small/Ministral unsupported cache, `gpt-6.3-astra` `>272K` null 30m write, or providers with undocumented cache write fees).
- Partitioned tokens on the segment:
  $$\text{TotalSegmentInput} = \text{CachedReadTokens} + \text{CacheWriteTokens} + \text{UncachedInputTokens}$$

### Stage 4 — 24-Hour Batch Processing ($\Delta_{\text{batch}}$)
Applied strictly to the deferrable fraction $b = \text{batchEligiblePercent} / 100$ per segment via `calculateBatchSavings`:
- Discounts $b \cdot \text{UncachedInputTokens}$ and $b \cdot \text{SegmentOutputTokens}$.
- **No Double Counting with Caching**:
  - Already-cached read tokens are excluded from base input batch discounting (`UncachedInputTokens` is disjoint from cached tokens).
  - Additional batch savings on cached read tokens apply **only** when `pricing.batch.stackableWithCache === "supported"` **and** a dedicated `batchCachedInputPer1M !== null` rate is verified (OpenAI). In that case, only the residual difference $(r_{\text{cached\_read}} - r_{\text{batch\_cached\_read}})$ is credited to $\Delta_{\text{batch}}$.
- DeepSeek (`unsupported`), Together AI text LLMs (`0%` discount), Gemini (`null`), and Astra `>272K` (`null` batch tier) yield $\Delta_{\text{batch}} = 0$.

### Stage 5 — Hypothetical 20% Meterline Scenario
- Applied **exactly once** to `verifiedOptimizedMonthlyUsd` (when non-negative):
  $$\text{PostMeterlineMonthlyUsd} = \text{VerifiedOptimizedMonthlyUsd} \cdot (1 - 0.20)$$
- Reported separately with `isHypothetical: true` and an explicit disclaimer; never mixed into `totalVerifiedMonthlySavingsUsd`.

---

## 5. Known Limitations & Unavailable Scenarios

- Missing `evaluationDate` causes baselines or candidates with `effectiveSchedules` (e.g., `gemini-3.8-flash`) to fail closed (`unavailable` / skipped with warning).
- `meta-llama/Llama-3.1-8B-Instruct`, `gemini-2.5-pro`, and `deepseek-ai/DeepSeek-V4-Pro-0813` lack verified primary pricing (`null`) and cannot produce a verified baseline cost.
- `Qwen/Qwen3.5-9B`, `gpt-6-luna` (coding/agentic), and `ministral-8b-2512` (coding/agentic) lack verified task benchmark evidence and are excluded from affected recommendations.
- Separate cache-write pricing is undocumented (`null`) for `mistral-large-4` and `together/deepseek-ai-deepseek-v4.1-flash`, causing explicit cache-write scenarios to fail closed until primary write rates are documented.
