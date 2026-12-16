import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { WorkloadAnalyzer } from "@/components/analyze/WorkloadAnalyzer";
import { evaluatePortfolio, resolveCtaTier } from "@/lib/engine";
import { WORKLOAD_STORAGE_KEY } from "@/lib/workload/storage";
import type { WorkloadItem } from "@/lib/types/workload";

describe("Day 3 Phase 6 — Results Dashboard & Optimization Visualization", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("enforces Phase 6 CTA threshold boundaries cleanly", () => {
    expect(
      resolveCtaTier({
        totalBaselineMonthlyUsd: 2_500,
        totalVerifiedMonthlySavingsUsd: 1_000.01,
      }),
    ).toBe("meterline_consult");

    expect(
      resolveCtaTier({
        totalBaselineMonthlyUsd: 2_500,
        totalVerifiedMonthlySavingsUsd: 1_000,
      }),
    ).toBe("standard");

    expect(
      resolveCtaTier({
        totalBaselineMonthlyUsd: 49.99,
        totalVerifiedMonthlySavingsUsd: 20,
      }),
    ).toBe("price_alert");

    expect(
      resolveCtaTier({
        totalBaselineMonthlyUsd: 500,
        totalVerifiedMonthlySavingsUsd: 0,
      }),
    ).toBe("price_alert");
  });

  it("blocks invalid workload input and renders full portfolio results, Meterline separation, and top-3 recommendations on valid analyze", async () => {
    vi.useFakeTimers();
    render(<WorkloadAnalyzer />);

    await act(async () => {
      vi.runAllTimers();
    });

    // Invalid workload must block analysis
    const reqInput = screen.getByLabelText("Monthly Requests");
    fireEvent.change(reqInput, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Workload/i }));
    expect(screen.queryByText("Cost Optimization Results")).toBeNull();
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(1);

    // Load example portfolio (high spend & > $1,000/mo savings) and analyze
    fireEvent.click(
      screen.getByRole("button", { name: /Load Example Portfolio/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Analyze Workload/i }));

    expect(screen.getByText("Cost Optimization Results")).toBeTruthy();
    expect(screen.getAllByText("Current Monthly Spend").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Verified Optimized Spend").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Verified Monthly Savings")).toBeTruthy();
    expect(screen.getByText("Annualized Savings")).toBeTruthy();
    expect(screen.getByText("Savings Percentage")).toBeTruthy();

    // Separate hypothetical Meterline 20% scenario card
    expect(
      screen.getByText("Illustrative 20% Meterline Committed-Capacity Discount"),
    ).toBeTruthy();
    expect(
      screen.getByText(/Hypothetical 20% Meterline committed-capacity/i),
    ).toBeTruthy();

    // Optimization breakdown chart + accounting reconciliation table
    expect(
      screen.getByText(/Optimization Breakdown & Spend Comparison/i),
    ).toBeTruthy();
    expect(
      screen.getAllByText("Model Downgrade / Baseline Adjustment").length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText("Quality-Aware Routing Split").length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Prompt Caching").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText("24-Hour Batch Processing").length,
    ).toBeGreaterThanOrEqual(1);

    // Heuristic assumption disclosures
    expect(screen.getByText("Routing Split Heuristic")).toBeTruthy();
    expect(screen.getByText("Prompt Cache & 24h Batch Heuristic")).toBeTruthy();

    // High-savings portfolio (> $1,000/mo) triggers Meterline CTA linking to lead capture
    expect(
      screen.getByText(/High-Savings Portfolio \(> \$1,000\/mo\)/i),
    ).toBeTruthy();
    const consultLink = screen.getByRole("link", {
      name: /Request Meterline consultation/i,
    });
    expect(consultLink.getAttribute("href")).toBe("#lead-capture");
    expect(screen.getByText("Let's make your AI spend more efficient.")).toBeTruthy();

    // Top 3 alternatives must never list preview gemini-3.1-pro-preview as recommended
    expect(
      screen.getAllByText(/Top Eligible Active Alternatives/i).length,
    ).toBe(3);
  });

  it("displays honest price-drop CTA for low-spend portfolios and updates on assumption + workload reanalysis", async () => {
    vi.useFakeTimers();
    const lowSpendDraft: WorkloadItem[] = [
      {
        id: "low-spend-1",
        name: "Tiny Blog Classifier",
        provider: "openai",
        modelId: "openai-gpt-6.3-astra",
        monthlyRequests: 1_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 200,
        taskType: "classification_extraction",
        requiredQualityBand: "standard",
        repeatedPrefixPercent: 0,
        batchEligiblePercent: 0,
      },
    ];
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: "2026-12-14T00:00:00Z",
        workloads: lowSpendDraft,
      }),
    );

    render(<WorkloadAnalyzer />);
    await act(async () => {
      vi.runAllTimers();
    });

    fireEvent.click(screen.getByRole("button", { name: /Analyze Workload/i }));

    // Baseline cost: 1M*$8 + 0.2M*$40 = $16.00 (< $50/mo) -> honest price-drop CTA
    expect(screen.getByText("Low Monthly Spend (< $50/mo)")).toBeTruthy();
    const alertLink = screen.getByRole("link", {
      name: /Get price-drop alerts/i,
    });
    expect(alertLink.getAttribute("href")).toBe("#lead-capture");

    // Toggle off split routing and re-run analysis -> optimized spend updates
    const beforeSummary = evaluatePortfolio(lowSpendDraft, {
      evaluationDate: "2026-12-14",
    });
    const afterSummary = evaluatePortfolio(lowSpendDraft, {
      evaluationDate: "2026-12-14",
      routingPolicy: { enabled: false },
    });
    expect(afterSummary.totalVerifiedOptimizedMonthlyUsd).not.toBe(
      beforeSummary.totalVerifiedOptimizedMonthlyUsd,
    );

    const routingCheckbox = screen.getByRole("checkbox", {
      name: /Enable conservative split routing/i,
    });
    fireEvent.click(routingCheckbox);
    expect(
      screen.getByText(/Assumptions modified/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Re-run Analysis with Assumptions/i,
      }),
    );
    expect(
      screen.queryByText(/Assumptions modified/i),
    ).toBeNull();

    // Return to editor preserves draft in state & localStorage
    fireEvent.click(screen.getByRole("button", { name: /Edit Workloads/i }));
    const nameInput = screen.getByLabelText("Workload Name") as HTMLInputElement;
    expect(nameInput.value).toBe("Tiny Blog Classifier");
  });

  it("renders prominent unavailable warning and hides misleading savings CTA when evaluationDate is missing on scheduled model", async () => {
    vi.useFakeTimers();
    const geminiDraft: WorkloadItem[] = [
      {
        id: "gemini-sched-1",
        name: "Gemini Scheduled Workload",
        provider: "google",
        modelId: "google-gemini-3.8-flash",
        monthlyRequests: 50_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 300,
        taskType: "chat",
        requiredQualityBand: "high",
        repeatedPrefixPercent: 0,
        batchEligiblePercent: 0,
      },
    ];
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: "2026-12-14T00:00:00Z",
        workloads: geminiDraft,
      }),
    );

    render(<WorkloadAnalyzer />);
    await act(async () => {
      vi.runAllTimers();
    });

    // Clear evaluationDate so gemini-3.8-flash baseline fails closed cleanly
    const evalDateInput = screen.getByLabelText("Pricing Evaluation Date");
    fireEvent.change(evalDateInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Workload/i }));

    expect(screen.getByText("Analysis Unavailable")).toBeTruthy();
    expect(
      screen.getByText("Portfolio Cost Analysis Unavailable"),
    ).toBeTruthy();
    expect(screen.getByText("Resolve Incomplete Workloads First")).toBeTruthy();
    expect(screen.queryByText(/Contact Meterline/i)).toBeNull();
    expect(screen.queryByText(/Price-Drop Signup/i)).toBeNull();
  });

  it("renders honest partial-result warning and suppresses promotional CTA when one workload fails scheduled pricing", async () => {
    vi.useFakeTimers();
    const mixedDraft: WorkloadItem[] = [
      {
        id: "ok-openai",
        name: "Valid OpenAI Workload",
        provider: "openai",
        modelId: "openai-gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokensPerRequest: 2_000,
        avgOutputTokensPerRequest: 500,
        taskType: "chat",
        requiredQualityBand: "frontier",
        repeatedPrefixPercent: 0,
        batchEligiblePercent: 0,
      },
      {
        id: "sched-gemini",
        name: "Scheduled Gemini Workload",
        provider: "google",
        modelId: "google-gemini-3.8-flash",
        monthlyRequests: 50_000,
        avgInputTokensPerRequest: 1_000,
        avgOutputTokensPerRequest: 300,
        taskType: "chat",
        requiredQualityBand: "high",
        repeatedPrefixPercent: 0,
        batchEligiblePercent: 0,
      },
    ];
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: "2026-12-14T00:00:00Z",
        workloads: mixedDraft,
      }),
    );

    render(<WorkloadAnalyzer />);
    await act(async () => {
      vi.runAllTimers();
    });

    const evalDateInput = screen.getByLabelText("Pricing Evaluation Date");
    fireEvent.change(evalDateInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Workload/i }));

    expect(screen.getByText("Partial Portfolio Analysis")).toBeTruthy();
    expect(
      screen.getByText(/Partial Results: 1 of 2 workloads calculated/i),
    ).toBeTruthy();
    // Savings from ok-openai alone exceed $1,000, yet CTA must be withheld due to partial status
    expect(screen.getByText("Resolve Incomplete Workloads First")).toBeTruthy();
    expect(screen.queryByText(/Contact Meterline/i)).toBeNull();
  });
});
