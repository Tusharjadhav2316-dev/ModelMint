// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/reports/publicReport", () => ({
  getPublicReportForRoute: vi.fn(),
}));

import PublicReportPage, {
  generateMetadata,
} from "@/app/r/[slug]/page";
import { getPublicReportForRoute } from "@/lib/reports/publicReport";
import type { PublicReport, PublicReportSnapshot } from "@/lib/types/database";

const mockGet = vi.mocked(getPublicReportForRoute);

function snapshot(overrides: Partial<PublicReportSnapshot> = {}): PublicReportSnapshot {
  return {
    schemaVersion: "1.0",
    catalogVersion: "2026-12-14",
    generatedAt: "2026-12-14T00:00:00.000Z",
    summary: {
      currentMonthlyUsd: 100,
      verifiedOptimizedMonthlyUsd: 60,
      verifiedMonthlySavingsUsd: 40,
      verifiedSavingsPct: 40,
      illustrativeMeterlineMonthlyUsd: 54,
      illustrativeMeterlineSavingsUsd: 6,
      ctaTier: "standard",
    },
    assumptions: {
      routingSplitSource: "User-configured easy-traffic share of 60%.",
      cachingHitRateAssumption: "Warm-hit share of repeated prefix assumed at 85%.",
      batchTurnaroundNote: "Batch-eligible traffic is evaluated at 24-hour turnaround only where provider batch pricing is verified.",
      meterlineDiscountDisclaimer: "Meterline discount is hypothetical and not a verified provider price.",
    },
    workloads: [
      {
        label: "Workload 1",
        taskType: "chat",
        qualityRequirement: "basic",
        monthlyRequests: 10_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
        repeatedPrefixPct: 0,
        batchEligiblePct: 0,
        currentModelName: "Current Model",
        currentProvider: "openai",
        recommendedModelName: "Recommended Model",
        recommendedProvider: "openai",
        currentMonthlyUsd: 100,
        verifiedOptimizedMonthlyUsd: 60,
        verifiedSavingsUsd: 40,
        downgradeDeltaUsd: 10,
        routingDeltaUsd: 20,
        cachingDeltaUsd: 5,
        batchDeltaUsd: 5,
        topOptions: [],
      },
    ],
    ...overrides,
  };
}

function report(overrides: Partial<PublicReport> = {}): PublicReport {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "mm_publicslug",
    publicSnapshot: snapshot(),
    createdAt: "2026-12-14T00:00:00.000Z",
    expiresAt: "2027-03-14T00:00:00.000Z",
    ...overrides,
  };
}

const params = Promise.resolve({ slug: "mm_publicslug" });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PublicReportPage", () => {
  it("renders KPIs, hypothetical Meterline labeling, and no private ids", async () => {
    mockGet.mockResolvedValueOnce(report());
    const ui = await PublicReportPage({ params });
    render(ui);

    expect(screen.getByText("Baseline monthly")).toBeTruthy();
    expect(screen.getByText("Verified monthly savings")).toBeTruthy();
    expect(screen.getByText("Meterline discount scenario")).toBeTruthy();
    expect(screen.getByText("Hypothetical")).toBeTruthy();
    expect(screen.getByText("Workload 1")).toBeTruthy();
    expect(screen.getByText("Start analysis")).toBeTruthy();
    expect(document.body.textContent).not.toContain(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("handles empty optional top options and zero deltas", async () => {
    mockGet.mockResolvedValueOnce(
      report({
        publicSnapshot: snapshot({
          workloads: [
            {
              ...snapshot().workloads[0],
              downgradeDeltaUsd: 0,
              routingDeltaUsd: 0,
              cachingDeltaUsd: 0,
              batchDeltaUsd: 0,
              topOptions: [],
            },
          ],
        }),
      }),
    );
    const ui = await PublicReportPage({ params });
    render(ui);
    expect(screen.getByText("No verified savings techniques applied")).toBeTruthy();
    expect(screen.queryByText("Top verified options")).toBeNull();
  });

  it("returns not found for missing and expired reports", async () => {
    mockGet.mockResolvedValueOnce(null);
    await expect(PublicReportPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");

    mockGet.mockResolvedValueOnce(
      report({ expiresAt: "2020-01-01T00:00:00.000Z" }),
    );
    await expect(PublicReportPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("generateMetadata", () => {
  it("uses only public snapshot fields for title, description, and social URLs", async () => {
    mockGet.mockResolvedValueOnce(report());
    const metadata = await generateMetadata({ params });
    const json = JSON.stringify(metadata);

    expect(metadata.title).toContain("verified savings");
    expect(metadata.description).toContain("baseline");
    expect(metadata.alternates?.canonical).toBe(
      "http://localhost:3000/r/mm_publicslug",
    );
    expect(json).toContain("/r/mm_publicslug/opengraph-image");
    expect(json).not.toContain("11111111-1111-4111-8111-111111111111");
    expect(json).not.toContain("Private Customer");
  });
});
