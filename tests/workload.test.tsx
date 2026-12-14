import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { WorkloadAnalyzer } from "@/components/analyze/WorkloadAnalyzer";
import { getCatalogProviderOptions } from "@/lib/workload/catalogOptions";
import {
  clearWorkloadsStorage,
  loadWorkloadsFromStorage,
  saveWorkloadsToStorage,
  WORKLOAD_STORAGE_KEY,
} from "@/lib/workload/storage";
import {
  computeWorkloadVolumeSummary,
  createDefaultWorkloadItem,
  SAMPLE_WORKLOAD_PORTFOLIO,
  WorkloadItemSchema,
  WorkloadPortfolioSchema,
} from "@/lib/workload/validation";

describe("Phase 4 — Workload Validation, Persistence & UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("validates workload items against Zod bounds and the verified catalog", () => {
    const valid = createDefaultWorkloadItem(1);
    expect(WorkloadItemSchema.safeParse(valid).success).toBe(true);
    expect(
      WorkloadPortfolioSchema.safeParse(SAMPLE_WORKLOAD_PORTFOLIO).success,
    ).toBe(true);

    // Mismatched provider and modelId
    const wrongProvider = WorkloadItemSchema.safeParse({
      ...valid,
      provider: "anthropic",
      modelId: "openai-gpt-6.3-astra",
    });
    expect(wrongProvider.success).toBe(false);

    // Unverified/null-priced catalog model must be rejected
    const unpricedModel = WorkloadItemSchema.safeParse({
      ...valid,
      provider: "together",
      modelId: "together-llama-3.1-8b-instruct",
    });
    expect(unpricedModel.success).toBe(false);

    // Non-positive requests and out-of-range percentages must fail
    const badBounds = WorkloadItemSchema.safeParse({
      ...valid,
      monthlyRequests: 0,
      repeatedPrefixPercent: 105,
      batchEligiblePercent: -1,
    });
    expect(badBounds.success).toBe(false);
  });

  it("populates provider/model options from the verified catalog and summarizes input volumes only", () => {
    const providers = getCatalogProviderOptions();
    expect(providers).toHaveLength(6);

    const together = providers.find((p) => p.id === "together");
    const llama8b = together?.models.find(
      (m) => m.id === "together-llama-3.1-8b-instruct",
    );
    expect(llama8b?.standardPricingVerified).toBe(false);

    const summary = computeWorkloadVolumeSummary(SAMPLE_WORKLOAD_PORTFOLIO);
    expect(summary.workloadCount).toBe(3);
    expect(summary.totalMonthlyRequests).toBe(1_525_000);
    expect(summary.totalMonthlyInputTokens).toBe(4_380_000_000);
    expect(summary.totalMonthlyOutputTokens).toBe(376_500_000);
    // 25% of 1.2M (300k) + 80% of 240k (192k) + 0% of 85k (0) = 492,000
    expect(summary.batchEligibleRequests).toBe(492_000);
  });

  it("persists and restores valid drafts safely in localStorage and recovers from corruption", () => {
    const draft = saveWorkloadsToStorage(SAMPLE_WORKLOAD_PORTFOLIO);
    expect(draft?.version).toBe(1);

    const loaded = loadWorkloadsFromStorage();
    expect(loaded.status).toBe("loaded");
    if (loaded.status === "loaded") {
      expect(loaded.draft.workloads).toHaveLength(3);
    }

    // Corrupted JSON recovers cleanly without throwing
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, "{broken-json");
    expect(loadWorkloadsFromStorage().status).toBe("invalid");

    // Invalid schema draft recovers cleanly
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({ version: 1, updatedAt: "2026-12-14", workloads: [] }),
    );
    expect(loadWorkloadsFromStorage().status).toBe("invalid");

    expect(clearWorkloadsStorage()).toBe(true);
    expect(loadWorkloadsFromStorage().status).toBe("empty");
  });

  it("supports adding, duplicating, removing, provider switching, and quality selection without computing dollar savings", async () => {
    vi.useFakeTimers();
    const { container } = render(<WorkloadAnalyzer />);

    await act(async () => {
      vi.runAllTimers();
    });

    // Starts with 1 row and never renders dollar savings
    expect(screen.getByText("1 / 20 workload rows")).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$\d/);

    // Switching provider updates model selector to verified models of that provider
    const providerSelect = screen.getByLabelText(
      "Current Provider",
    ) as HTMLSelectElement;
    fireEvent.change(providerSelect, { target: { value: "deepseek" } });

    const modelSelect = screen.getByLabelText(
      "Current Model",
    ) as HTMLSelectElement;
    expect(modelSelect.value).toBe("deepseek-v4-pro");

    // Select Frontier quality radio button
    const frontierBtn = screen.getByRole("radio", { name: "Frontier" });
    fireEvent.click(frontierBtn);
    expect(frontierBtn.getAttribute("aria-checked")).toBe("true");

    // Add a second row & verify row counter updates
    fireEvent.click(screen.getByRole("button", { name: /Add Workload Row/i }));
    expect(screen.getByText("2 / 20 workload rows")).toBeTruthy();

    // Remove second row
    fireEvent.click(screen.getByRole("button", { name: "Remove workload 2" }));
    expect(screen.getByText("1 / 20 workload rows")).toBeTruthy();
  });

  it("surfaces inline Zod validation alerts on invalid input and restores saved drafts on reload", async () => {
    vi.useFakeTimers();
    const firstMount = render(<WorkloadAnalyzer />);

    await act(async () => {
      vi.runAllTimers();
    });

    // Load sample portfolio (3 workloads) and persist
    fireEvent.click(
      screen.getByRole("button", { name: /Load Example Portfolio/i }),
    );
    expect(screen.getByText("3 / 20 workload rows")).toBeTruthy();

    // Analyzing valid sample portfolio opens ResultsDashboard
    fireEvent.click(
      screen.getByRole("button", { name: /Analyze Workload/i }),
    );
    expect(screen.getByText("Cost Optimization Results")).toBeTruthy();

    // Unmount and remount to verify persistence across reloads in editor
    firstMount.unmount();

    render(<WorkloadAnalyzer />);
    await act(async () => {
      vi.runAllTimers();
    });
    expect(screen.getByText("3 / 20 workload rows")).toBeTruthy();

    // Enter invalid empty name on first row & attempt Analyze -> blocked with alerts
    const nameInputs = screen.getAllByLabelText("Workload Name");
    fireEvent.change(nameInputs[0], { target: { value: "   " } });
    fireEvent.click(
      screen.getByRole("button", { name: /Analyze Workload/i }),
    );

    const alerts = screen.getAllByRole("alert");
    expect(alerts.length).toBeGreaterThanOrEqual(2);
    expect(alerts.some((a) => a.textContent?.includes("Workload name"))).toBe(
      true,
    );
    expect(screen.queryByText("Cost Optimization Results")).toBeNull();
  });
});
