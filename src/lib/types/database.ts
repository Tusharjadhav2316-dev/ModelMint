export type QualityBand = "basic" | "standard" | "high" | "frontier";

export type CtaTier = "meterline_consult" | "standard" | "price_alert";

export type MonthlySpendBand =
  | "under_100"
  | "100_500"
  | "500_2000"
  | "2000_10000"
  | "over_10000";

export type LeadIntent =
  | "report_email"
  | "meterline_consult"
  | "price_alert";

export type LeadEmailStatus = "not_requested" | "sent" | "failed";

export type LLMUsageStatus =
  | "reserved"
  | "settled"
  | "released"
  | "expired"
  | "failed_cap_exceeded";

export type BudgetReservationStatus =
  | "reserved"
  | "settled"
  | "released"
  | "expired";

export interface PublicReportTopOption {
  modelName: string;
  provider: string;
  monthlyUsd: number;
  qualityBand: QualityBand;
  tradeoffNote: string;
}

export interface PublicReportWorkloadItem {
  label: string;
  taskType: string;
  qualityRequirement: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
  currentModelName: string;
  currentProvider: string;
  recommendedModelName: string;
  recommendedProvider: string;
  currentMonthlyUsd: number;
  verifiedOptimizedMonthlyUsd: number;
  verifiedSavingsUsd: number;
  downgradeDeltaUsd: number;
  routingDeltaUsd: number;
  cachingDeltaUsd: number;
  batchDeltaUsd: number;
  topOptions: PublicReportTopOption[];
}

export interface PublicReportSummary {
  currentMonthlyUsd: number;
  verifiedOptimizedMonthlyUsd: number;
  verifiedMonthlySavingsUsd: number;
  verifiedSavingsPct: number;
  illustrativeMeterlineMonthlyUsd: number;
  illustrativeMeterlineSavingsUsd: number;
  ctaTier: CtaTier;
}

export interface PublicReportAssumptions {
  routingSplitSource: string;
  cachingHitRateAssumption: string;
  batchTurnaroundNote: string;
  meterlineDiscountDisclaimer: string;
}

export interface PublicReportSnapshot {
  schemaVersion: "1.0";
  catalogVersion: string;
  generatedAt: string;
  summary: PublicReportSummary;
  assumptions: PublicReportAssumptions;
  workloads: PublicReportWorkloadItem[];
}

export interface PublicReport {
  id: string;
  slug: string;
  publicSnapshot: PublicReportSnapshot;
  createdAt: string;
  expiresAt: string;
}

export interface PublishReportResult {
  id: string;
  slug: string;
  isPublished: boolean;
  createdAt: string;
  expiresAt: string;
  replayed: boolean;
}

export interface Lead {
  id: string;
  reportId: string | null;
  idempotencyKey: string;
  email: string;
  company: string | null;
  role: string | null;
  monthlySpendBand: MonthlySpendBand | null;
  intent: LeadIntent;
  consent: true;
  emailStatus: LeadEmailStatus;
  createdAt: string;
}

export interface LLMUsage {
  id: string;
  provider: string;
  model: string;
  requestId: string;
  usageDate: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  actualCostUsd: number | null;
  status: LLMUsageStatus;
  createdAt: string;
  settledAt: string | null;
}

export interface LLMBudgetReservation {
  id: string;
  requestId: string;
  reservationDate: string;
  reservedAmountUsd: number;
  actualAmountUsd: number | null;
  status: BudgetReservationStatus;
  expiresAt: string;
  createdAt: string;
  settledAt: string | null;
}

export interface BudgetReservationResult {
  approved: boolean;
  code:
    | "RESERVED"
    | "DUPLICATE_REQUEST_ID"
    | "DAILY_CAP_EXCEEDED"
    | "INVALID_REQUEST_ID"
    | "INVALID_RESERVATION_AMOUNT"
    | "INVALID_TTL"
    | "INVALID_PROVIDER_OR_MODEL";
  reservationId: string | null;
  reservationDate: string;
  reservedAmountUsd: number;
  remainingDailyBudgetUsd: number;
  dailyCapUsd: number;
  expiresAt: string | null;
}

export interface BudgetSettlementResult {
  settled: boolean;
  code:
    | "SETTLED"
    | "SETTLEMENT_CAP_EXCEEDED"
    | "NOT_FOUND"
    | "ALREADY_SETTLED"
    | "ALREADY_RELEASED"
    | "RESERVATION_EXPIRED"
    | "INVALID_REQUEST_ID"
    | "INVALID_ACTUAL_AMOUNT"
    | "INVALID_TOKEN_COUNT";
  actualAmountUsd: number;
  dailyTotalUsd: number;
  remainingDailyBudgetUsd: number;
}

export interface BudgetReleaseResult {
  released: boolean;
  code: string;
  remainingDailyBudgetUsd: number;
}
