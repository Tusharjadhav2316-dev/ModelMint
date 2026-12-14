import type {
  CapabilitySupport,
  LifecycleStatus,
  ProviderId,
  TaskType,
  VerificationState,
} from "@/lib/types/catalog";
import type { QualityBand } from "@/lib/types/database";

export interface WorkloadItem {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  taskType: TaskType;
  requiredQualityBand: QualityBand;
  repeatedPrefixPercent: number;
  batchEligiblePercent: number;
}

export interface WorkloadVolumeSummary {
  workloadCount: number;
  totalMonthlyRequests: number;
  totalMonthlyInputTokens: number;
  totalMonthlyOutputTokens: number;
  totalMonthlyTokens: number;
  batchEligibleRequests: number;
  repeatedPrefixInputTokens: number;
}

export interface StoredWorkloadDraft {
  version: 1;
  updatedAt: string;
  workloads: WorkloadItem[];
}

export interface CatalogModelOption {
  id: string;
  provider: ProviderId;
  displayName: string;
  apiModelId: string;
  lifecycle: LifecycleStatus;
  contextWindowTokens: number | null;
  standardPricingVerified: boolean;
  cacheState: VerificationState;
  cacheSupported: CapabilitySupport;
  batchState: VerificationState;
  batchSupported: CapabilitySupport;
  batchDiscountFraction: number | null;
}

export interface CatalogProviderOption {
  id: ProviderId;
  displayName: string;
  isThirdPartyHost: boolean;
  exceptionNote: string | null;
  models: CatalogModelOption[];
}
