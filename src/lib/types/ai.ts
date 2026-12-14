import type { WorkloadItem } from "@/lib/types/workload";

export type FieldProvenance = "explicit" | "inferred" | "defaulted";

export type ExtractedWorkloadField =
  | "name"
  | "provider"
  | "modelId"
  | "monthlyRequests"
  | "avgInputTokensPerRequest"
  | "avgOutputTokensPerRequest"
  | "taskType"
  | "requiredQualityBand"
  | "repeatedPrefixPercent"
  | "batchEligiblePercent";

export type WorkloadProvenanceMap = Record<
  ExtractedWorkloadField,
  FieldProvenance
>;

export interface ExtractedWorkloadDraft {
  workload: WorkloadItem;
  provenance: WorkloadProvenanceMap;
  notes: string[];
}

export interface WorkloadParseRequestPayload {
  description: string;
}

export interface WorkloadParseSuccessResponse {
  ok: true;
  modelUsed: string;
  drafts: ExtractedWorkloadDraft[];
  warnings: string[];
  usageMetadataAvailable: boolean;
}

export interface WorkloadParseErrorResponse {
  ok: false;
  code:
    | "INVALID_REQUEST"
    | "INPUT_TOO_LONG"
    | "RATE_LIMITED"
    | "API_KEY_MISSING"
    | "BUDGET_UNAVAILABLE"
    | "BUDGET_EXHAUSTED"
    | "GEMINI_TIMEOUT"
    | "GEMINI_UPSTREAM_ERROR"
    | "EXTRACTION_INVALID";
  error: string;
  retryable: boolean;
}
