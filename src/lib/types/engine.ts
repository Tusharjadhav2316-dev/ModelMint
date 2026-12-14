import type { ProviderId, TaskType } from "@/lib/types/catalog";
import type { CtaTier, QualityBand } from "@/lib/types/database";
import type { WorkloadItem } from "@/lib/types/workload";

export interface RoutingPolicy {
  enabled: boolean;
  /** Fraction of requests (0..1) assumed safe to route to the cheaper quality-eligible model. */
  easyTrafficShare: number;
  /** Documented rationale/origin of the split assumption. */
  assumptionSource: string;
}

export interface CachingPolicy {
  /** Fraction of repeated-prefix input tokens assumed to hit a warm cache (0..1). */
  warmHitShareOfPrefix: number;
  /** Preferred TTL when explicit cache-write pricing exists. */
  preferredWriteTtl: "5m" | "30m" | "1h" | "12h";
  /** Documented rationale/disclaimer for the unmeasured warm-hit assumption. */
  assumptionSource: string;
}

export interface MeterlineScenarioPolicy {
  /** Hypothetical illustrative discount (0.20 = 20%); never treated as verified provider pricing. */
  discountFraction: number;
  disclaimer: string;
}

export interface CostEngineOptions {
  /** Required YYYY-MM-DD date whenever pricing records include effective date schedules. */
  evaluationDate?: string;
  /** Explicit time window for providers like DeepSeek; never silently defaults to off_peak. */
  timeWindow?: "peak" | "off_peak";
  /** Optional explicit regional modifier ID verified for the relevant provider pricing records. */
  regionalModifierId?: string | null;
  routingPolicy?: Partial<RoutingPolicy>;
  cachingPolicy?: Partial<CachingPolicy>;
  meterlinePolicy?: Partial<MeterlineScenarioPolicy>;
}

export interface TokenCostBreakdown {
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

export interface RecommendedModelOption {
  modelId: string;
  apiModelId: string;
  displayName: string;
  provider: ProviderId;
  providerDisplayName: string;
  qualityBand: QualityBand;
  contextWindowTokens: number | null;
  estimatedMonthlyUsd: number;
  estimatedMonthlySavingsVsBaselineUsd: number;
  savingsPercentVsBaseline: number;
  tradeoffNote: string;
  limitations: string;
}

export interface OptimizationLeverBreakdown {
  modelDowngradeDeltaUsd: number;
  qualityRoutingDeltaUsd: number;
  promptCachingDeltaUsd: number;
  batchProcessingDeltaUsd: number;
  totalVerifiedSavingsUsd: number;
}

export interface RoutingAllocationSummary {
  applied: boolean;
  easyModelId: string | null;
  easyModelName: string | null;
  easyTrafficShare: number;
  hardModelId: string | null;
  hardModelName: string | null;
  hardTrafficShare: number;
  reason: string;
}

export interface MeterlineScenarioResult {
  isHypothetical: true;
  discountFraction: number;
  postDiscountMonthlyUsd: number;
  incrementalSavingsUsd: number;
  combinedSavingsVsBaselineUsd: number;
  disclaimer: string;
}

export interface WorkloadCostAnalysis {
  workloadId: string;
  workloadName: string;
  taskType: TaskType;
  requiredQualityBand: QualityBand;
  baselineStatus: "verified" | "unavailable";
  baselineUnavailableReason: string | null;
  baselineModelId: string;
  baselineModelName: string;
  baselineProvider: ProviderId;
  baselineCost: TokenCostBreakdown | null;
  recommendationStatus: "available" | "unavailable";
  recommendationUnavailableReason: string | null;
  recommendedPrimaryModelId: string | null;
  recommendedPrimaryModelName: string | null;
  recommendedPrimaryProvider: ProviderId | null;
  topOptions: RecommendedModelOption[];
  routing: RoutingAllocationSummary;
  leverBreakdown: OptimizationLeverBreakdown | null;
  verifiedOptimizedMonthlyUsd: number | null;
  annualVerifiedSavingsUsd: number | null;
  verifiedSavingsPercent: number | null;
  meterlineScenario: MeterlineScenarioResult | null;
  warnings: string[];
  notes: string[];
}

export interface PortfolioCostAnalysis {
  status: "complete" | "partial" | "unavailable";
  evaluatedAtDate: string | null;
  workloadCount: number;
  calculableWorkloadCount: number;
  unavailableWorkloadIds: string[];
  totalBaselineMonthlyUsd: number;
  totalVerifiedOptimizedMonthlyUsd: number;
  totalVerifiedMonthlySavingsUsd: number;
  totalVerifiedAnnualSavingsUsd: number;
  totalVerifiedSavingsPercent: number;
  aggregatedLevers: OptimizationLeverBreakdown;
  illustrativeMeterline: MeterlineScenarioResult;
  suggestedCtaTier: CtaTier;
  routingPolicy: RoutingPolicy;
  cachingPolicy: CachingPolicy;
  workloads: WorkloadCostAnalysis[];
  warnings: string[];
}

export type EligibleCandidate = {
  workload: WorkloadItem;
  modelId: string;
  apiModelId: string;
  displayName: string;
  provider: ProviderId;
  providerDisplayName: string;
  qualityBand: QualityBand;
  contextWindowTokens: number | null;
  standardCost: TokenCostBreakdown;
  tradeoffNote: string;
  limitations: string;
};
