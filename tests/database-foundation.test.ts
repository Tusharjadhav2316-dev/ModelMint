import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("server-only", () => ({}));

import {
  CreateLeadInputSchema,
  PublishPublicReportInputSchema,
  PublicReportSnapshotSchema,
  ReportSlugSchema,
  ReserveBudgetInputSchema,
  SettleBudgetInputSchema,
} from "@/lib/db/validation";
import { mapPublicReportRow } from "@/lib/db/reports";
import {
  getPrivilegedSupabaseConfig,
  getPublicSupabaseConfig,
} from "@/lib/supabase/env";
import type { PublicReportSnapshot } from "@/lib/types/database";

function makeValidSnapshot(): PublicReportSnapshot {
  return {
    schemaVersion: "1.0",
    catalogVersion: "2026-12-14",
    generatedAt: "2026-12-14T14:30:00.000Z",
    summary: {
      currentMonthlyUsd: 2400,
      verifiedOptimizedMonthlyUsd: 1120,
      verifiedMonthlySavingsUsd: 1280,
      verifiedSavingsPct: 53.33,
      illustrativeMeterlineMonthlyUsd: 896,
      illustrativeMeterlineSavingsUsd: 224,
      ctaTier: "meterline_consult",
    },
    assumptions: {
      routingSplitSource: "Default documented split (60% easy / 40% complex)",
      cachingHitRateAssumption: "85% warm prefix cache hit rate within TTL",
      batchTurnaroundNote: "24-hour batch turnaround on eligible async share",
      meterlineDiscountDisclaimer:
        "Illustrative 20% Meterline committed-capacity assumption only.",
    },
    workloads: [
      {
        label: "Support Classifier",
        taskType: "classification",
        qualityRequirement: "standard",
        monthlyRequests: 1000000,
        avgInputTokens: 600,
        avgOutputTokens: 40,
        repeatedPrefixPct: 70,
        batchEligiblePct: 25,
        currentModelName: "Frontier Model A",
        currentProvider: "openai",
        recommendedModelName: "Standard Model B",
        recommendedProvider: "openai",
        currentMonthlyUsd: 2400,
        verifiedOptimizedMonthlyUsd: 1120,
        verifiedSavingsUsd: 1280,
        downgradeDeltaUsd: 900,
        routingDeltaUsd: 180,
        cachingDeltaUsd: 140,
        batchDeltaUsd: 60,
        topOptions: [
          {
            modelName: "Standard Model B",
            provider: "openai",
            monthlyUsd: 1120,
            qualityBand: "standard",
            tradeoffNote: "Meets standard classification floor at 53% lower cost.",
          },
        ],
      },
    ],
  };
}

describe("Database boundary unit & allowlist validation tests", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("accepts a valid allowlisted PublicReportSnapshot and maps PublicReport", () => {
    const snapshot = makeValidSnapshot();
    const mapped = mapPublicReportRow({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "rpt_AbCdEf123456",
      public_snapshot: snapshot,
      created_at: "2026-12-14T14:30:00.000Z",
      expires_at: "2027-03-14T14:30:00.000Z",
    });

    expect(mapped.slug).toBe("rpt_AbCdEf123456");
    expect(mapped.publicSnapshot.summary.ctaTier).toBe("meterline_consult");
  });

  it("rejects unknown top-level and nested PII keys via strict allowlist", () => {
    const withTopLevelEmail = {
      ...makeValidSnapshot(),
      email: "founder@example.com",
    };
    expect(PublicReportSnapshotSchema.safeParse(withTopLevelEmail).success).toBe(
      false
    );

    const withNestedCompany = makeValidSnapshot();
    (withNestedCompany.workloads[0] as unknown as Record<string, unknown>).company =
      "Acme Corp";
    expect(PublicReportSnapshotSchema.safeParse(withNestedCompany).success).toBe(
      false
    );

    const withOptionExtra = makeValidSnapshot();
    (
      withOptionExtra.workloads[0].topOptions[0] as unknown as Record<
        string,
        unknown
      >
    ).leadId = "lead-123";
    expect(PublicReportSnapshotSchema.safeParse(withOptionExtra).success).toBe(
      false
    );
  });

  it("rejects invalid or guessable report slugs", () => {
    expect(ReportSlugSchema.safeParse("short").success).toBe(false);
    expect(ReportSlugSchema.safeParse("bad/slug?with=chars").success).toBe(
      false
    );
    expect(ReportSlugSchema.safeParse("123456789012").success).toBe(true);
  });

  it("requires explicit consent to publish a report and to save a lead", () => {
    const publishAttempt = PublishPublicReportInputSchema.safeParse({
      slug: "rpt_AbCdEf123456",
      publicSnapshot: makeValidSnapshot(),
      catalogVersion: "2026-12-14",
      consentAccepted: false,
      consentAcceptedAt: "2026-12-14T14:30:00.000Z",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
    });
    expect(publishAttempt.success).toBe(false);

    const leadAttempt = CreateLeadInputSchema.safeParse({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      email: "engineer@company.io",
      consent: false,
    });
    expect(leadAttempt.success).toBe(false);
  });

  it("rejects negative token counts, negative usage costs, and invalid reservations", () => {
    expect(
      SettleBudgetInputSchema.safeParse({
        requestId: "req-1",
        actualAmountUsd: -0.01,
        inputTokens: 100,
        outputTokens: 50,
      }).success
    ).toBe(false);

    expect(
      SettleBudgetInputSchema.safeParse({
        requestId: "req-1",
        actualAmountUsd: 0.01,
        inputTokens: -1,
        outputTokens: 50,
      }).success
    ).toBe(false);

    expect(
      SettleBudgetInputSchema.safeParse({
        requestId: "req-1",
        actualAmountUsd: 0.01,
        inputTokens: 100,
        outputTokens: -5,
      }).success
    ).toBe(false);

    expect(
      ReserveBudgetInputSchema.safeParse({
        requestId: "req-1",
        reservedAmountUsd: 0,
      }).success
    ).toBe(false);

    expect(
      ReserveBudgetInputSchema.safeParse({
        requestId: "req-1",
        reservedAmountUsd: 4.0,
      }).success
    ).toBe(false);
  });

  it("rejects empty/whitespace strings, negative USD amounts, and malformed lead emails", () => {
    const emptyAssumption = makeValidSnapshot();
    emptyAssumption.assumptions.routingSplitSource = "   ";
    expect(PublicReportSnapshotSchema.safeParse(emptyAssumption).success).toBe(
      false
    );

    const negativeSummary = makeValidSnapshot();
    negativeSummary.summary.currentMonthlyUsd = -1;
    expect(PublicReportSnapshotSchema.safeParse(negativeSummary).success).toBe(
      false
    );

    const negativeOption = makeValidSnapshot();
    negativeOption.workloads[0].topOptions[0].monthlyUsd = -5;
    expect(PublicReportSnapshotSchema.safeParse(negativeOption).success).toBe(
      false
    );

    for (const badEmail of ["ab@", "user@domainwithoutdot", "bad email@test.com"]) {
      expect(
        CreateLeadInputSchema.safeParse({
          idempotencyKey: "33333333-3333-4333-8333-333333333333",
          email: badEmail,
          consent: true,
        }).success
      ).toBe(false);
    }
  });

  it("fails clearly when required Supabase environment variables are missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(() => getPublicSupabaseConfig()).toThrow(
      /Supabase public configuration error/
    );
    expect(() => getPrivilegedSupabaseConfig()).toThrow(
      /Supabase server configuration error|browser context/
    );
  });
});
