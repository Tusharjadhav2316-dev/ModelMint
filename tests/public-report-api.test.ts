// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/env", () => ({
  isSupabaseServerConfigured: vi.fn(() => true),
}));
vi.mock("@/lib/db/reports", () => ({
  publishPublicReport: vi.fn(),
}));

import { POST } from "@/app/api/reports/publish/route";
import { evaluatePortfolio } from "@/lib/engine/costEngine";
import { publishPublicReport } from "@/lib/db/reports";
import {
  buildPublicReportSnapshot,
  PublishReportRequestSchema,
} from "@/lib/reports/publicSnapshot";
import { clearInMemoryRateLimitsForTests } from "@/lib/security/rateLimit";
import type { PortfolioCostAnalysis } from "@/lib/types/engine";
import type { WorkloadItem } from "@/lib/types/workload";

const mockPublish = vi.mocked(publishPublicReport);
const WORKLOAD_ID = "123e4567-e89b-42d3-a456-426614174000";
const IDEMPOTENCY_KEY = "223e4567-e89b-42d3-a456-426614174000";

const workload: WorkloadItem = {
  id: WORKLOAD_ID,
  name: "Secret Customer Private Name",
  provider: "openai",
  modelId: "openai-gpt-6.3-astra",
  monthlyRequests: 10_000,
  avgInputTokensPerRequest: 1_000,
  avgOutputTokensPerRequest: 200,
  taskType: "chat",
  requiredQualityBand: "basic",
  repeatedPrefixPercent: 0,
  batchEligiblePercent: 0,
};

const assumptions = {
  evaluationDate: "2026-12-14",
  routingEnabled: true,
  easyTrafficPercent: 60,
  cacheWarmHitPercent: 85,
  preferredWriteTtl: "5m" as const,
};

function body(overrides: Record<string, unknown> = {}) {
  return {
    consentAccepted: true,
    idempotencyKey: IDEMPOTENCY_KEY,
    workloads: [workload],
    assumptions,
    ...overrides,
  };
}

function request(payload: unknown) {
  return new Request("http://localhost:3000/api/reports/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

describe("public report snapshot", () => {
  it("allowlists public fields and excludes private identifiers", () => {
    const portfolio = evaluatePortfolio([workload], {
      evaluationDate: "2026-12-14",
    });
    const snapshot = buildPublicReportSnapshot([workload], portfolio);
    const json = JSON.stringify(snapshot);

    expect(snapshot.schemaVersion).toBe("1.0");
    expect(snapshot.workloads[0]?.label).toBe("Workload 1");
    expect(snapshot.summary.currentMonthlyUsd).toBeGreaterThan(0);
    expect(json).not.toContain("Secret Customer Private Name");
    expect(json).not.toContain("secret@example.com");
    expect(json).not.toContain("apiKey");
    expect(json).not.toContain("requestId");
    expect(json).not.toContain(WORKLOAD_ID);
    expect(json).not.toContain("idempotency");
    expect(PublishReportRequestSchema.safeParse(body()).success).toBe(true);
  });

  it("keeps the snapshot an explicit allowlist under injected private fields", () => {
    const poisonedWorkload = {
      ...workload,
      name: "owner@example.com ACME",
      description: "raw prompt secret",
      apiKey: "sk-live-secret",
      requestId: "req_internal",
      supabaseId: "sb_secret",
      company: "ACME Corp",
      email: "owner@example.com",
      nested: { token: "tok" },
    } as unknown as WorkloadItem;
    const base = evaluatePortfolio([poisonedWorkload], {
      evaluationDate: "2026-12-14",
    });
    const poisonedPortfolio = {
      ...base,
      userEmail: "owner@example.com",
      company: "ACME Corp",
      apiKey: "sk-live-secret",
      requestId: "req_internal",
      supabaseId: "sb_secret",
      prompt: "raw prompt secret",
      workloads: base.workloads.map((analysis) => ({
        ...analysis,
        userEmail: "owner@example.com",
        company: "ACME Corp",
        apiKey: "sk-live-secret",
        requestId: "req_internal",
        supabaseId: "sb_secret",
        prompt: "raw prompt secret",
        internalBudgetReservationId: "reservation_secret",
      })),
    } as unknown as PortfolioCostAnalysis;

    const snapshot = buildPublicReportSnapshot([poisonedWorkload], poisonedPortfolio);
    const json = JSON.stringify(snapshot);
    for (const secret of [
      "owner@example.com",
      "ACME Corp",
      "sk-live-secret",
      "req_internal",
      "sb_secret",
      "raw prompt secret",
      "reservation_secret",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(Object.keys(snapshot).sort()).toEqual([
      "assumptions",
      "catalogVersion",
      "generatedAt",
      "schemaVersion",
      "summary",
      "workloads",
    ]);
    expect(Object.keys(snapshot.summary).sort()).toEqual([
      "ctaTier",
      "currentMonthlyUsd",
      "illustrativeMeterlineMonthlyUsd",
      "illustrativeMeterlineSavingsUsd",
      "verifiedMonthlySavingsUsd",
      "verifiedOptimizedMonthlyUsd",
      "verifiedSavingsPct",
    ]);
    expect(Object.keys(snapshot.assumptions).sort()).toEqual([
      "batchTurnaroundNote",
      "cachingHitRateAssumption",
      "meterlineDiscountDisclaimer",
      "routingSplitSource",
    ]);
    expect(Object.keys(snapshot.workloads[0] ?? {}).sort()).toEqual([
      "avgInputTokens",
      "avgOutputTokens",
      "batchDeltaUsd",
      "batchEligiblePct",
      "cachingDeltaUsd",
      "currentModelName",
      "currentMonthlyUsd",
      "currentProvider",
      "downgradeDeltaUsd",
      "label",
      "monthlyRequests",
      "qualityRequirement",
      "recommendedModelName",
      "recommendedProvider",
      "repeatedPrefixPct",
      "routingDeltaUsd",
      "taskType",
      "topOptions",
      "verifiedOptimizedMonthlyUsd",
      "verifiedSavingsUsd",
    ]);
  });
});

describe("POST /api/reports/publish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearInMemoryRateLimitsForTests();
    mockPublish.mockResolvedValue({
      id: "report-1",
      slug: "mm_publicslug",
      isPublished: true,
      createdAt: "2026-12-14T00:00:00.000Z",
      expiresAt: "2027-03-14T00:00:00.000Z",
      replayed: false,
    });
  });

  it("publishes a complete portfolio once and returns a public URL", async () => {
    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.report.slug).toBe("mm_publicslug");
    expect(json.report.url).toContain("/r/mm_publicslug");
    expect(json.report.expiresAt).toBe("2027-03-14T00:00:00.000Z");
    expect(mockPublish).toHaveBeenCalledTimes(1);
    const input = mockPublish.mock.calls[0]?.[0] as
      | { idempotencyKey?: string; expiresInDays?: number; publicSnapshot?: unknown }
      | undefined;
    expect(input?.idempotencyKey).toBe(IDEMPOTENCY_KEY);
    expect(input?.expiresInDays).toBe(90);
    expect(JSON.stringify(input?.publicSnapshot)).not.toContain(
      "Secret Customer Private Name",
    );
  });

  it("rejects missing consent", async () => {
    const response = await POST(request(body({ consentAccepted: false })));
    expect(response.status).toBe(400);
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("rejects private or unexpected payload fields", async () => {
    const response = await POST(
      request(
        body({
          workloads: [{ ...workload, email: "secret@example.com" }],
        }),
      ),
    );
    expect(response.status).toBe(400);
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("returns a safe error when the RPC fails", async () => {
    mockPublish.mockRejectedValueOnce(new Error("rpc internal detail"));
    const response = await POST(request(body()));
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).not.toContain("rpc internal detail");
    expect(JSON.parse(text).code).toBe("PUBLISH_FAILED");
  });

  it("passes the same idempotency key for repeated publish attempts", async () => {
    mockPublish.mockResolvedValueOnce({
      id: "report-1",
      slug: "mm_publicslug",
      isPublished: true,
      createdAt: "2026-12-14T00:00:00.000Z",
      expiresAt: "2027-03-14T00:00:00.000Z",
      replayed: false,
    });
    mockPublish.mockResolvedValueOnce({
      id: "report-1",
      slug: "mm_publicslug",
      isPublished: true,
      createdAt: "2026-12-14T00:00:00.000Z",
      expiresAt: "2027-03-14T00:00:00.000Z",
      replayed: true,
    });

    const first = await POST(request(body()));
    const second = await POST(request(body()));
    const firstJson = await first.json();
    const secondJson = await second.json();

    expect(firstJson.report.replayed).toBe(false);
    expect(secondJson.report.replayed).toBe(true);
    expect(secondJson.report.slug).toBe(firstJson.report.slug);
    expect(mockPublish).toHaveBeenCalledTimes(2);
    const secondInput = mockPublish.mock.calls[1]?.[0] as
      | { idempotencyKey?: string }
      | undefined;
    expect(secondInput?.idempotencyKey).toBe(IDEMPOTENCY_KEY);
  });

  it("rejects nested unexpected private fields", async () => {
    const response = await POST(
      request(
        body({
          assumptions: { ...assumptions, secret: "x" },
          workloads: [{ ...workload, meta: { email: "secret@example.com" } }],
        }),
      ),
    );
    expect(response.status).toBe(400);
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it("rate limits repeated publish attempts per IP", async () => {
    for (let i = 0; i < 5; i += 1) {
      const ok = await POST(request(body()));
      expect(ok.status).toBe(200);
    }
    const limited = await POST(request(body()));
    const json = await limited.json();
    expect(limited.status).toBe(429);
    expect(json.code).toBe("RATE_LIMITED");
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });
});
