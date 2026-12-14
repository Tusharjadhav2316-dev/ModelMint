import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";

vi.mock("server-only", () => ({}));

import { AiWorkloadIntake } from "@/components/analyze/AiWorkloadIntake";
import { WorkloadAnalyzer } from "@/components/analyze/WorkloadAnalyzer";
import { getGeminiServerConfig, isGeminiConfigured } from "@/lib/ai/geminiConfig";
import { getCatalogProviderOptions } from "@/lib/workload/catalogOptions";
import type { WorkloadParseSuccessResponse } from "@/lib/types/ai";

describe("Phase 7 — Gemini intake UI & client boundary", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it("16 & 17. renders Explicit/Inferred/Defaulted tags and propagates inline edits on apply", async () => {
    const providerOptions = getCatalogProviderOptions();
    const onApply = vi.fn();

    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          modelUsed: "gemini-2.5-flash",
          drafts: [
            {
              workload: {
                id: "ai-workload-1",
                name: "Extracted Support Bot",
                provider: "openai",
                modelId: "openai-gpt-6.3-astra",
                monthlyRequests: 100000,
                avgInputTokensPerRequest: 2000,
                avgOutputTokensPerRequest: 500,
                taskType: "chat",
                requiredQualityBand: "standard",
                repeatedPrefixPercent: 60,
                batchEligiblePercent: 30,
              },
              provenance: {
                name: "explicit",
                provider: "explicit",
                modelId: "explicit",
                monthlyRequests: "explicit",
                avgInputTokensPerRequest: "explicit",
                avgOutputTokensPerRequest: "explicit",
                taskType: "inferred",
                requiredQualityBand: "inferred",
                repeatedPrefixPercent: "explicit",
                batchEligiblePercent: "defaulted",
              },
              notes: ["Applied editable default for batchEligiblePercent."],
            },
          ],
          warnings: [],
          usageMetadataAvailable: true,
        } satisfies WorkloadParseSuccessResponse),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <AiWorkloadIntake
        providerOptions={providerOptions}
        existingRowCount={1}
        onApplyWorkloads={onApply}
      />,
    );

    const textarea = screen.getByLabelText("Plain-English workload description");
    fireEvent.change(textarea, {
      target: {
        value: "100k OpenAI GPT-6.3 Astra chatbot requests with 60% prefix reuse",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract workloads/i }));

    await waitFor(() => {
      expect(screen.getByText(/Review Extracted Workloads/i)).toBeTruthy();
    });

    expect(screen.getAllByText("Explicit").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Inferred").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Defaulted").length).toBeGreaterThan(0);

    const requestsInput = screen.getByLabelText("Monthly Requests") as HTMLInputElement;
    fireEvent.change(requestsInput, { target: { value: "250000" } });

    fireEvent.click(
      screen.getByRole("button", { name: /confirm & apply to editor/i }),
    );

    expect(onApply).toHaveBeenCalledTimes(1);
    const appliedWorkloads = onApply.mock.calls[0][0] as Array<{
      monthlyRequests: number;
      name: string;
    }>;
    expect(appliedWorkloads[0].name).toBe("Extracted Support Bot");
    expect(appliedWorkloads[0].monthlyRequests).toBe(250000);
  });

  it("18. preserves manual entry fallback when Gemini intake returns 503", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: false,
          code: "API_KEY_MISSING",
          error:
            "AI workload extraction is unavailable because the server Gemini API key is not configured.",
          retryable: false,
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<WorkloadAnalyzer />);

    const textarea = screen.getByLabelText("Plain-English workload description");
    fireEvent.change(textarea, {
      target: { value: "50,000 chat messages monthly" },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract workloads/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("API_KEY_MISSING");
    });

    const analyzeBtn = screen.getByRole("button", {
      name: /analyze workload/i,
    });
    expect(analyzeBtn).toBeTruthy();
    fireEvent.click(analyzeBtn);

    await waitFor(() => {
      expect(screen.getByText(/Cost Optimization Results/i)).toBeTruthy();
      expect(screen.getByText(/Verified Analysis Complete/i)).toBeTruthy();
    });
  });

  it("18b. renders loading, timeout/retryable, rate-limit, and budget-exhausted states cleanly", async () => {
    let resolveFetch!: (value: Response) => void;
    global.fetch = vi.fn().mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<WorkloadAnalyzer />);
    const textarea = screen.getByLabelText("Plain-English workload description");
    fireEvent.change(textarea, {
      target: { value: "100k chat requests on GPT-6.3 Astra" },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract workloads/i }));

    expect(screen.getByText(/Extracting Workloads.../i)).toBeTruthy();

    resolveFetch(
      new Response(
        JSON.stringify({
          ok: false,
          code: "GEMINI_TIMEOUT",
          error: "Gemini extraction timed out after 15 seconds.",
          retryable: true,
        }),
        { status: 504, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("GEMINI_TIMEOUT");
    });
    expect(screen.getByRole("button", { name: /retry/i })).toBeTruthy();

    // Retry returns non-retryable 429 BUDGET_EXHAUSTED
    global.fetch = vi.fn().mockImplementationOnce(async () =>
      new Response(
        JSON.stringify({
          ok: false,
          code: "BUDGET_EXHAUSTED",
          error: "Daily $3.50 AI budget reached.",
          retryable: false,
        }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("BUDGET_EXHAUSTED");
    });
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
  });

  it("18c. applies edited AI drafts into WorkloadAnalyzer and runs deterministic analysis", async () => {
    global.fetch = vi.fn().mockImplementationOnce(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          modelUsed: "gemini-2.5-flash",
          drafts: [
            {
              workload: {
                id: "ai-workload-1",
                name: "AI Support Pipeline",
                provider: "openai",
                modelId: "openai-gpt-6.3-astra",
                monthlyRequests: 150000,
                avgInputTokensPerRequest: 2000,
                avgOutputTokensPerRequest: 400,
                taskType: "chat",
                requiredQualityBand: "standard",
                repeatedPrefixPercent: 60,
                batchEligiblePercent: 20,
              },
              provenance: {
                name: "inferred",
                provider: "explicit",
                modelId: "explicit",
                monthlyRequests: "explicit",
                avgInputTokensPerRequest: "explicit",
                avgOutputTokensPerRequest: "explicit",
                taskType: "inferred",
                requiredQualityBand: "inferred",
                repeatedPrefixPercent: "explicit",
                batchEligiblePercent: "explicit",
              },
              notes: [],
            },
          ],
          warnings: [],
          usageMetadataAvailable: true,
        } satisfies WorkloadParseSuccessResponse),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<WorkloadAnalyzer />);

    fireEvent.change(screen.getByLabelText("Plain-English workload description"), {
      target: { value: "150k support chats on GPT-6.3 Astra" },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract workloads/i }));

    await waitFor(() => {
      expect(screen.getByText(/Review Extracted Workloads/i)).toBeTruthy();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /confirm & apply to editor/i }),
    );

    expect(
      (screen.getByLabelText("Workload Name") as HTMLInputElement).value,
    ).toBe("AI Support Pipeline");

    fireEvent.click(screen.getByRole("button", { name: /analyze workload/i }));
    expect(screen.getByText(/Cost Optimization Results/i)).toBeTruthy();
    expect(screen.getByText("AI Support Pipeline")).toBeTruthy();
  });

  it("19b. blocks access to Gemini server config in browser environments", () => {
    expect(typeof window).toBe("object");
    expect(() => getGeminiServerConfig()).toThrow(/Security violation/i);
    expect(isGeminiConfigured()).toBe(false);
  });
});
