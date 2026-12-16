import { z } from "zod";

export const REPORT_SLUG_REGEX = /^[A-Za-z0-9_-]{12,32}$/;

export const ReportSlugSchema = z
  .string()
  .trim()
  .regex(
    REPORT_SLUG_REGEX,
    "Invalid report slug format (expected 12-32 URL-safe characters)"
  );

export const QualityBandSchema = z.enum([
  "basic",
  "standard",
  "high",
  "frontier",
]);

export const CtaTierSchema = z.enum([
  "meterline_consult",
  "standard",
  "price_alert",
]);

export const MonthlySpendBandSchema = z.enum([
  "under_100",
  "100_500",
  "500_2000",
  "2000_10000",
  "over_10000",
]);

export const LeadIntentSchema = z.enum([
  "report_email",
  "meterline_consult",
  "price_alert",
]);

export const PublicReportTopOptionSchema = z
  .object({
    modelName: z.string().trim().min(1).max(120),
    provider: z.string().trim().min(1).max(80),
    monthlyUsd: z.number().finite().nonnegative(),
    qualityBand: QualityBandSchema,
    tradeoffNote: z.string().trim().min(1).max(400),
  })
  .strict();

export const PublicReportWorkloadItemSchema = z
  .object({
    label: z.string().trim().min(1).max(160),
    taskType: z.string().trim().min(1).max(80),
    qualityRequirement: z.string().trim().min(1).max(40),
    monthlyRequests: z.number().finite().positive(),
    avgInputTokens: z.number().finite().nonnegative(),
    avgOutputTokens: z.number().finite().nonnegative(),
    repeatedPrefixPct: z.number().finite().min(0).max(100),
    batchEligiblePct: z.number().finite().min(0).max(100),
    currentModelName: z.string().trim().min(1).max(120),
    currentProvider: z.string().trim().min(1).max(80),
    recommendedModelName: z.string().trim().min(1).max(120),
    recommendedProvider: z.string().trim().min(1).max(80),
    currentMonthlyUsd: z.number().finite().nonnegative(),
    verifiedOptimizedMonthlyUsd: z.number().finite().nonnegative(),
    verifiedSavingsUsd: z.number().finite(),
    downgradeDeltaUsd: z.number().finite(),
    routingDeltaUsd: z.number().finite(),
    cachingDeltaUsd: z.number().finite(),
    batchDeltaUsd: z.number().finite(),
    topOptions: z.array(PublicReportTopOptionSchema).max(3),
  })
  .strict();

export const PublicReportSummarySchema = z
  .object({
    currentMonthlyUsd: z.number().finite().nonnegative(),
    verifiedOptimizedMonthlyUsd: z.number().finite().nonnegative(),
    verifiedMonthlySavingsUsd: z.number().finite(),
    verifiedSavingsPct: z.number().finite(),
    illustrativeMeterlineMonthlyUsd: z.number().finite().nonnegative(),
    illustrativeMeterlineSavingsUsd: z.number().finite(),
    ctaTier: CtaTierSchema,
  })
  .strict();

export const PublicReportAssumptionsSchema = z
  .object({
    routingSplitSource: z.string().trim().min(1).max(300),
    cachingHitRateAssumption: z.string().trim().min(1).max(300),
    batchTurnaroundNote: z.string().trim().min(1).max(300),
    meterlineDiscountDisclaimer: z.string().trim().min(1).max(400),
  })
  .strict();

export const PublicReportSnapshotSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    catalogVersion: z.string().trim().min(1).max(60),
    generatedAt: z.string().trim().min(1).max(64),
    summary: PublicReportSummarySchema,
    assumptions: PublicReportAssumptionsSchema,
    workloads: z.array(PublicReportWorkloadItemSchema).min(1).max(50),
  })
  .strict();

export const PublishPublicReportInputSchema = z
  .object({
    slug: ReportSlugSchema,
    publicSnapshot: PublicReportSnapshotSchema,
    catalogVersion: z.string().trim().min(1).max(60),
    consentAccepted: z.literal(true),
    consentAcceptedAt: z.string().datetime(),
    idempotencyKey: z.string().uuid(),
    expiresInDays: z.number().int().min(1).max(365).default(90),
  })
  .strict();

export const CreateLeadInputSchema = z
  .object({
    reportId: z.string().uuid().nullable().optional(),
    idempotencyKey: z.string().uuid(),
    email: z.string().trim().email().max(320),
    company: z.string().trim().max(160).nullable().optional(),
    role: z.string().trim().max(120).nullable().optional(),
    monthlySpendBand: MonthlySpendBandSchema.nullable().optional(),
    intent: LeadIntentSchema.default("report_email"),
    consent: z.literal(true),
  })
  .strict();

export const SubmitLeadRequestSchema = z
  .object({
    email: z.string().trim().email().max(320),
    company: z.string().trim().min(1).max(160),
    role: z.string().trim().min(1).max(120),
    monthlySpendBand: MonthlySpendBandSchema,
    intent: LeadIntentSchema.default("report_email"),
    consent: z.literal(true),
    idempotencyKey: z.string().uuid(),
    reportSlug: ReportSlugSchema.optional(),
  })
  .strict();

export const ReserveBudgetInputSchema = z
  .object({
    requestId: z.string().trim().min(1).max(128),
    reservedAmountUsd: z.number().finite().positive().max(3.5),
    ttlSeconds: z.number().int().min(10).max(300).default(60),
    provider: z.string().trim().min(1).max(64).default("google"),
    model: z.string().trim().min(1).max(128).default("gemini-2.5-flash"),
  })
  .strict();

export const SettleBudgetInputSchema = z
  .object({
    requestId: z.string().trim().min(1).max(128),
    actualAmountUsd: z.number().finite().nonnegative(),
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
  })
  .strict();

export const ReleaseBudgetInputSchema = z
  .object({
    requestId: z.string().trim().min(1).max(128),
  })
  .strict();
