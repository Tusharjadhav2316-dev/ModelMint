import { z } from "zod";
import { getModelById, getPricingForModel } from "@/lib/catalog";
import { ProviderIdSchema, TaskTypeSchema } from "@/lib/catalog/validation";
import { QualityBandSchema } from "@/lib/db/validation";
import type {
  WorkloadItem,
  WorkloadVolumeSummary,
} from "@/lib/types/workload";

export const MAX_WORKLOAD_ROWS = 20;
export const MAX_MONTHLY_REQUESTS = 1_000_000_000;
export const MAX_TOKENS_PER_REQUEST = 2_000_000;

export const WorkloadItemSchema = z
  .object({
    id: z.string().trim().min(1, "Workload row ID is required.").max(64),
    name: z
      .string()
      .trim()
      .min(1, "Workload name is required.")
      .max(80, "Workload name must be 80 characters or fewer."),
    provider: ProviderIdSchema,
    modelId: z.string().trim().min(1, "Select a catalog model."),
    monthlyRequests: z
      .number({
        error: "Monthly requests must be a whole number.",
      })
      .int("Monthly requests must be a whole number.")
      .min(1, "Monthly requests must be at least 1.")
      .max(
        MAX_MONTHLY_REQUESTS,
        `Monthly requests cannot exceed ${MAX_MONTHLY_REQUESTS.toLocaleString()}.`,
      ),
    avgInputTokensPerRequest: z
      .number({
        error: "Average input tokens must be a whole number.",
      })
      .int("Average input tokens must be a whole number.")
      .min(1, "Average input tokens must be at least 1.")
      .max(
        MAX_TOKENS_PER_REQUEST,
        `Average input tokens cannot exceed ${MAX_TOKENS_PER_REQUEST.toLocaleString()}.`,
      ),
    avgOutputTokensPerRequest: z
      .number({
        error: "Average output tokens must be a whole number.",
      })
      .int("Average output tokens must be a whole number.")
      .min(1, "Average output tokens must be at least 1.")
      .max(
        MAX_TOKENS_PER_REQUEST,
        `Average output tokens cannot exceed ${MAX_TOKENS_PER_REQUEST.toLocaleString()}.`,
      ),
    taskType: TaskTypeSchema,
    requiredQualityBand: QualityBandSchema,
    repeatedPrefixPercent: z
      .number({
        error: "Repeated prefix share must be a percentage from 0 to 100.",
      })
      .finite("Repeated prefix share must be a finite number.")
      .min(0, "Repeated prefix share cannot be below 0%.")
      .max(100, "Repeated prefix share cannot exceed 100%."),
    batchEligiblePercent: z
      .number({
        error: "24h batch-eligible share must be a percentage from 0 to 100.",
      })
      .finite("24h batch-eligible share must be a finite number.")
      .min(0, "Batch-eligible share cannot be below 0%.")
      .max(100, "Batch-eligible share cannot exceed 100%."),
  })
  .strict()
  .superRefine((item, ctx) => {
    const model = getModelById(item.modelId);
    if (!model) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: "Selected model was not found in the verified catalog.",
      });
      return;
    }

    if (model.provider !== item.provider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${model.displayName}" belongs to provider "${model.provider}", not "${item.provider}".`,
      });
    }

    const pricing = getPricingForModel(model.id);
    if (
      model.verification.standardPricing !== "verified" ||
      !pricing ||
      pricing.standardVerificationState !== "verified" ||
      pricing.standardRate.inputPer1M === null ||
      pricing.standardRate.outputPer1M === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Pricing for "${model.displayName}" is unverified/unavailable (null) and cannot be modeled.`,
      });
    }
  });

export const WorkloadPortfolioSchema = z
  .array(WorkloadItemSchema)
  .min(1, "Add at least one workload to analyze.")
  .max(
    MAX_WORKLOAD_ROWS,
    `You can analyze up to ${MAX_WORKLOAD_ROWS} workloads at once.`,
  );

export function createDefaultWorkloadItem(
  index = 1,
  id?: string,
): WorkloadItem {
  return {
    id: id ?? `workload-${index}`,
    name: `Workload ${index}`,
    provider: "openai",
    modelId: "openai-gpt-6.3-astra",
    monthlyRequests: 100_000,
    avgInputTokensPerRequest: 1_800,
    avgOutputTokensPerRequest: 350,
    taskType: "classification_extraction",
    requiredQualityBand: "standard",
    repeatedPrefixPercent: 45,
    batchEligiblePercent: 30,
  };
}

export const SAMPLE_WORKLOAD_PORTFOLIO: WorkloadItem[] = [
  {
    id: "sample-ticket-triage",
    name: "Support Ticket Classification",
    provider: "openai",
    modelId: "openai-gpt-6.3-astra",
    monthlyRequests: 1_200_000,
    avgInputTokensPerRequest: 1_500,
    avgOutputTokensPerRequest: 120,
    taskType: "classification_extraction",
    requiredQualityBand: "standard",
    repeatedPrefixPercent: 60,
    batchEligiblePercent: 25,
  },
  {
    id: "sample-night-digests",
    name: "Daily Meeting Digests",
    provider: "anthropic",
    modelId: "anthropic-claude-opus-5-5",
    monthlyRequests: 240_000,
    avgInputTokensPerRequest: 6_500,
    avgOutputTokensPerRequest: 650,
    taskType: "summarization",
    requiredQualityBand: "high",
    repeatedPrefixPercent: 35,
    batchEligiblePercent: 80,
  },
  {
    id: "sample-pr-review",
    name: "PR Code Review Assistant",
    provider: "google",
    modelId: "google-gemini-3.1-pro-preview",
    monthlyRequests: 85_000,
    avgInputTokensPerRequest: 12_000,
    avgOutputTokensPerRequest: 900,
    taskType: "code_generation",
    requiredQualityBand: "high",
    repeatedPrefixPercent: 40,
    batchEligiblePercent: 0,
  },
];

export function computeWorkloadVolumeSummary(
  workloads: WorkloadItem[],
): WorkloadVolumeSummary {
  let totalMonthlyRequests = 0;
  let totalMonthlyInputTokens = 0;
  let totalMonthlyOutputTokens = 0;
  let batchEligibleRequests = 0;
  let repeatedPrefixInputTokens = 0;

  for (const item of workloads) {
    const reqs = Number.isFinite(item.monthlyRequests)
      ? Math.max(0, item.monthlyRequests)
      : 0;
    const inPerReq = Number.isFinite(item.avgInputTokensPerRequest)
      ? Math.max(0, item.avgInputTokensPerRequest)
      : 0;
    const outPerReq = Number.isFinite(item.avgOutputTokensPerRequest)
      ? Math.max(0, item.avgOutputTokensPerRequest)
      : 0;
    const prefixPct = Number.isFinite(item.repeatedPrefixPercent)
      ? Math.min(100, Math.max(0, item.repeatedPrefixPercent))
      : 0;
    const batchPct = Number.isFinite(item.batchEligiblePercent)
      ? Math.min(100, Math.max(0, item.batchEligiblePercent))
      : 0;

    const rowInputTokens = reqs * inPerReq;
    const rowOutputTokens = reqs * outPerReq;

    totalMonthlyRequests += reqs;
    totalMonthlyInputTokens += rowInputTokens;
    totalMonthlyOutputTokens += rowOutputTokens;
    batchEligibleRequests += Math.round(reqs * (batchPct / 100));
    repeatedPrefixInputTokens += Math.round(rowInputTokens * (prefixPct / 100));
  }

  return {
    workloadCount: workloads.length,
    totalMonthlyRequests,
    totalMonthlyInputTokens,
    totalMonthlyOutputTokens,
    totalMonthlyTokens: totalMonthlyInputTokens + totalMonthlyOutputTokens,
    batchEligibleRequests,
    repeatedPrefixInputTokens,
  };
}
