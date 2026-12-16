import { randomBytes } from "node:crypto";

import { z } from "zod";

import { CATALOG_CHECKED_DATE } from "@/lib/catalog";
import {
  PublicReportSnapshotSchema,
  PublicReportWorkloadItemSchema,
} from "@/lib/db/validation";
import type { PortfolioCostAnalysis } from "@/lib/types/engine";
import { WorkloadPortfolioSchema } from "@/lib/workload/validation";
import type { WorkloadItem } from "@/lib/types/workload";

export type PublicReportSnapshot = z.infer<typeof PublicReportSnapshotSchema>;
export type PublicReportSnapshotWorkload = z.infer<
  typeof PublicReportWorkloadItemSchema
>;

const WriteTtlSchema = z.enum(["5m", "30m", "1h", "12h"]);

export const PublishReportAssumptionsSchema = z
  .object({
    evaluationDate: z.string().trim().max(10).optional(),
    routingEnabled: z.boolean(),
    easyTrafficPercent: z.number().finite().min(0).max(100),
    cacheWarmHitPercent: z.number().finite().min(0).max(100),
    preferredWriteTtl: WriteTtlSchema.optional(),
    includePreferredWriteTtl: z.boolean().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.includePreferredWriteTtl === true && !value.preferredWriteTtl) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredWriteTtl"],
        message: "preferredWriteTtl is required when included",
      });
    }
  });

export const PublishReportRequestSchema = z
  .object({
    consentAccepted: z.literal(true),
    idempotencyKey: z.string().uuid(),
    workloads: WorkloadPortfolioSchema,
    assumptions: PublishReportAssumptionsSchema,
  })
  .strict();

export type PublishReportRequest = z.infer<typeof PublishReportRequestSchema>;

function roundUsd(value: number): number {
  return Math.round(value * 100) / 100;
}

function requireAnalysis(portfolio: PortfolioCostAnalysis, workloadId: string) {
  const analysis = portfolio.workloads.find(
    (candidate) => candidate.workloadId === workloadId,
  );
  if (!analysis) throw new Error(`Missing analysis for workload ${workloadId}`);
  return analysis;
}

function requireNumber(value: number | null, field: string): number {
  if (value === null || !Number.isFinite(value)) {
    throw new Error(`Missing required public report field: ${field}`);
  }
  return value;
}

export function generatePublicReportSlug(): string {
  return `mm_${randomBytes(18).toString("base64url")}`;
}

export function buildPublicReportSnapshot(
  workloads: WorkloadItem[],
  portfolio: PortfolioCostAnalysis,
  generatedAt = new Date().toISOString(),
  catalogVersion = CATALOG_CHECKED_DATE,
): PublicReportSnapshot {
  const snapshotWorkloads: PublicReportSnapshotWorkload[] = workloads.map(
    (workload, index) => {
      const analysis = requireAnalysis(portfolio, workload.id);
      const lever = analysis.leverBreakdown;
      const baselineMonthlyUsd = requireNumber(
        analysis.baselineCost?.totalCostUsd ?? null,
        "baselineCost.totalCostUsd",
      );
      const optimizedMonthlyUsd = requireNumber(
        analysis.verifiedOptimizedMonthlyUsd,
        "verifiedOptimizedMonthlyUsd",
      );
      const recommendedModelName =
        analysis.recommendedPrimaryModelName ?? analysis.baselineModelName;
      const recommendedProvider =
        analysis.recommendedPrimaryProvider ?? analysis.baselineProvider;

      return {
        label: `Workload ${index + 1}`,
        taskType: analysis.taskType,
        qualityRequirement: analysis.requiredQualityBand,
        monthlyRequests: workload.monthlyRequests,
        avgInputTokens: workload.avgInputTokensPerRequest,
        avgOutputTokens: workload.avgOutputTokensPerRequest,
        repeatedPrefixPct: workload.repeatedPrefixPercent,
        batchEligiblePct: workload.batchEligiblePercent,
        currentModelName: analysis.baselineModelName,
        currentProvider: analysis.baselineProvider,
        recommendedModelName,
        recommendedProvider,
        currentMonthlyUsd: roundUsd(baselineMonthlyUsd),
        verifiedOptimizedMonthlyUsd: roundUsd(optimizedMonthlyUsd),
        verifiedSavingsUsd: roundUsd(
          lever?.totalVerifiedSavingsUsd ?? baselineMonthlyUsd - optimizedMonthlyUsd,
        ),
        downgradeDeltaUsd: roundUsd(lever?.modelDowngradeDeltaUsd ?? 0),
        routingDeltaUsd: roundUsd(lever?.qualityRoutingDeltaUsd ?? 0),
        cachingDeltaUsd: roundUsd(lever?.promptCachingDeltaUsd ?? 0),
        batchDeltaUsd: roundUsd(lever?.batchProcessingDeltaUsd ?? 0),
        topOptions: (analysis.topOptions ?? []).slice(0, 3).map((option) => ({
          modelName: option.displayName,
          provider: option.provider,
          monthlyUsd: roundUsd(option.estimatedMonthlyUsd),
          qualityBand: option.qualityBand,
          tradeoffNote:
            option.tradeoffNote?.trim() || "Verified lower-cost option.",
        })),
      };
    },
  );

  const snapshot: PublicReportSnapshot = {
    schemaVersion: "1.0",
    catalogVersion,
    generatedAt,
    summary: {
      currentMonthlyUsd: roundUsd(portfolio.totalBaselineMonthlyUsd),
      verifiedOptimizedMonthlyUsd: roundUsd(
        portfolio.totalVerifiedOptimizedMonthlyUsd,
      ),
      verifiedMonthlySavingsUsd: roundUsd(
        portfolio.totalVerifiedMonthlySavingsUsd,
      ),
      verifiedSavingsPct: portfolio.totalVerifiedSavingsPercent,
      illustrativeMeterlineMonthlyUsd: roundUsd(
        portfolio.illustrativeMeterline.postDiscountMonthlyUsd,
      ),
      illustrativeMeterlineSavingsUsd: roundUsd(
        portfolio.illustrativeMeterline.incrementalSavingsUsd,
      ),
      ctaTier: portfolio.suggestedCtaTier,
    },
    assumptions: {
      routingSplitSource: portfolio.routingPolicy.enabled
        ? `User-configured easy-traffic share of ${roundUsd(portfolio.routingPolicy.easyTrafficShare * 100)}%.`
        : "Quality-aware routing disabled for this report.",
      cachingHitRateAssumption: `Warm-hit share of repeated prefix assumed at ${roundUsd(portfolio.cachingPolicy.warmHitShareOfPrefix * 100)}%.`,
      batchTurnaroundNote:
        "Batch-eligible traffic is evaluated at 24-hour turnaround only where provider batch pricing is verified.",
      meterlineDiscountDisclaimer: portfolio.illustrativeMeterline.disclaimer,
    },
    workloads: snapshotWorkloads,
  };

  return PublicReportSnapshotSchema.parse(snapshot);
}
