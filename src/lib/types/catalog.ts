import type { QualityBand } from "@/lib/types/database";

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type HostingPlatform =
  | "openai-native"
  | "anthropic-native"
  | "google-gemini-api"
  | "mistral-la-plateforme"
  | "deepseek-api"
  | "together-serverless";

export type CatalogGrouping = "flagship" | "mid-tier" | "economical";

export type LifecycleStatus =
  | "active"
  | "preview"
  | "deprecated"
  | "retired";

export type VerificationState = "verified" | "unverified" | "unavailable";

export type CapabilitySupport = "supported" | "unsupported" | "unknown";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarization"
  | "code_generation"
  | "rag_qa"
  | "agentic_multistep";

export type CapabilityKey =
  | "chat"
  | "reasoning"
  | "coding"
  | "classificationExtraction"
  | "summarization"
  | "ragQa"
  | "agenticToolUse";

export type CapabilityMatrix = Record<CapabilityKey, CapabilitySupport>;

export interface SourceCitation {
  label: string;
  url: string;
  checkedAt: string;
  note?: string;
}

export interface VerificationMatrix {
  identity: VerificationState;
  standardPricing: VerificationState;
  conditionalPricing: VerificationState;
  cachePricing: VerificationState;
  batchPricing: VerificationState;
  capabilities: VerificationState;
  contextWindow: VerificationState;
  benchmarkEvidence: VerificationState;
}

export interface TokenRateSet {
  inputPer1M: number | null;
  outputPer1M: number | null;
}

export interface ContextTierRate {
  id: string;
  label: string;
  minPromptTokens: number;
  maxPromptTokens: number | null;
  inputPer1M: number | null;
  outputPer1M: number | null;
  cachedInputPer1M: number | null;
  cacheWrite30mPer1M?: number | null;
  cacheWrite12hPer1M?: number | null;
  cacheWrite5mPer1M?: number | null;
  cacheWrite1hPer1M?: number | null;
  batchInputPer1M?: number | null;
  batchOutputPer1M?: number | null;
  state: VerificationState;
}

export interface TimeWindowRate {
  id: string;
  label: "peak" | "off_peak";
  scheduleNote: string;
  weekdaysOnly: boolean;
  discountFraction: number | null;
  inputPer1M: number | null;
  outputPer1M: number | null;
  cachedInputPer1M: number | null;
  state: VerificationState;
}

export interface EffectiveSchedule {
  id: string;
  label: string;
  validFrom: string | null;
  validUntil: string | null;
  inputPer1M: number | null;
  outputPer1M: number | null;
  state: VerificationState;
}

export interface RegionalModifierApplicability {
  standard: boolean;
  cache: boolean;
  batch: boolean;
}

export interface RegionalModifier {
  id: string;
  region: string;
  multiplier: number;
  surchargePercent: number | null;
  appliesTo: RegionalModifierApplicability;
  note: string;
  state: VerificationState;
}

export interface CachePricingSpec {
  state: VerificationState;
  supported: CapabilitySupport;
  cachedInputPer1M: number | null;
  cacheWrite30mPer1M: number | null;
  cacheWrite12hPer1M: number | null;
  cacheWrite5mPer1M: number | null;
  cacheWrite1hPer1M: number | null;
  minPrefixTokens: number | null;
  ttlNotes: string | null;
  automaticKvCache: boolean;
}

export interface BatchPricingSpec {
  state: VerificationState;
  supported: CapabilitySupport;
  discountFraction: number | null;
  batchInputPer1M: number | null;
  batchOutputPer1M: number | null;
  batchCachedInputPer1M: number | null;
  turnAroundHours: number | null;
  stackableWithCache: CapabilitySupport;
  endpointRestriction: string | null;
}

export interface PricingRecord {
  id: string;
  currency: "USD";
  unit: "1M_tokens";
  standardVerificationState: VerificationState;
  standardRate: TokenRateSet;
  contextTiers: ContextTierRate[];
  timeWindows: TimeWindowRate[];
  effectiveSchedules: EffectiveSchedule[];
  regionalModifiers: RegionalModifier[];
  cache: CachePricingSpec;
  batch: BatchPricingSpec;
  conditions: string[];
  sources: SourceCitation[];
  checkedAt: string;
  effectiveDate: string | null;
}

export interface ProviderMetadata {
  id: ProviderId;
  displayName: string;
  hostingPlatform: HostingPlatform;
  isThirdPartyHost: boolean;
  officialModelDocsUrl: string;
  officialPricingUrl: string;
  cacheDocsUrl: string | null;
  batchDocsUrl: string | null;
  activeCountExceptionNote: string | null;
  summaryNotes: string[];
  checkedAt: string;
}

export interface ModelCatalogEntry {
  id: string;
  provider: ProviderId;
  hostingPlatform: HostingPlatform;
  displayName: string;
  apiModelId: string;
  apiAliases: string[];
  modelCreator: string;
  modelFamily: string;
  catalogGrouping: CatalogGrouping;
  isOpenWeight: boolean | "unverified";
  licenseName: string | null;
  licenseState: VerificationState;
  licenseSource: SourceCitation | null;
  lifecycle: LifecycleStatus;
  deprecationDate: string | null;
  retirementDate: string | null;
  lifecycleNote: string | null;
  contextWindowTokens: number | null;
  maxOutputTokens: number | null;
  pricingId: string;
  capabilities: CapabilityMatrix;
  verification: VerificationMatrix;
  identitySource: SourceCitation;
  capabilitySource: SourceCitation | null;
  notes: string[];
}

export interface ModelTierPlacement {
  id: string;
  task: TaskType;
  modelId: string;
  assignedBand: QualityBand | "unverified";
  benchmarkState: VerificationState;
  eligibleForRecommendation: boolean;
  evidenceSource: SourceCitation | null;
  evidenceDateOrVersion: string | null;
  justification: string;
  limitations: string;
  confidence: "high" | "medium" | "low" | "none";
}

export interface CatalogLifecycleCounts {
  active: number;
  preview: number;
  deprecated: number;
  retired: number;
  total: number;
}

export interface EligibilityCheckOptions {
  task?: TaskType;
  requiredQualityBand?: QualityBand;
  requiredCapabilities?: CapabilityKey[];
  includePreview?: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

export interface PricingContextOptions {
  promptTokensPerRequest?: number;
  evaluationDate?: string;
  timeWindow?: "peak" | "off_peak";
  regionalModifierId?: string | null;
}

export interface ResolvedRateResult {
  pricingAvailable: boolean;
  reason?: string;
  inputPer1M: number | null;
  outputPer1M: number | null;
  cachedInputPer1M: number | null;
  appliedContextTierId: string | null;
  appliedTimeWindowId: string | null;
  appliedScheduleId: string | null;
  appliedRegionalModifierId: string | null;
}

export interface StandardCostResult {
  calculable: boolean;
  reason?: string;
  inputCostUsd: number | null;
  outputCostUsd: number | null;
  totalCostUsd: number | null;
  resolvedRate: ResolvedRateResult;
}

export interface CacheSavingsOptions extends PricingContextOptions {
  cachedInputTokens: number;
  prefixTokensPerRequest?: number;
  cacheWriteTokens?: number;
  cacheWriteTtl?: "5m" | "30m" | "1h" | "12h";
}

export interface CacheSavingsResult {
  applicable: boolean;
  reason?: string;
  baselineCachedSliceCostUsd: number | null;
  cacheReadCostUsd: number | null;
  cacheWritePremiumCostUsd: number | null;
  netCacheSavingsUsd: number | null;
}

export interface BatchSavingsOptions extends PricingContextOptions {
  batchInputTokens: number;
  batchOutputTokens: number;
}

export interface BatchSavingsResult {
  applicable: boolean;
  reason?: string;
  standardBatchSliceCostUsd: number | null;
  discountedBatchSliceCostUsd: number | null;
  batchSavingsUsd: number | null;
}
