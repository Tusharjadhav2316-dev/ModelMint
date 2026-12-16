// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShareReportPanel } from "@/components/analyze/ShareReportPanel";
import type { WorkloadItem } from "@/lib/types/workload";

const workload: WorkloadItem = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  name: "Private Customer Name",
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

function renderPanel() {
  return render(
    <ShareReportPanel
      workloads={[workload]}
      assumptions={assumptions}
      preferredWriteTtlExplicit={false}
    />,
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ShareReportPanel", () => {
  it("requires explicit confirmation and does not publish on cancel", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Share report" }));
    expect(screen.getByText(/never includes your email/i)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Share report" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("publishes only after consent and shows the public URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        ok: true,
        report: {
          slug: "mm_publicslug",
          url: "http://localhost:3000/r/mm_publicslug",
          expiresAt: "2027-03-14T00:00:00.000Z",
          replayed: false,
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Share report" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm & publish" }));

    await screen.findByDisplayValue("http://localhost:3000/r/mm_publicslug");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/reports/publish");
    const sent = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(sent.consentAccepted).toBe(true);
    expect(sent.idempotencyKey).toBeTruthy();
    expect(sent.workloads).toEqual([workload]);
    expect(sent.assumptions).toMatchObject({
      includePreferredWriteTtl: false,
      routingEnabled: true,
    });
  });

  it("shows loading state and prevents duplicate publish clicks", async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Share report" }));
    const confirm = screen.getByRole("button", { name: "Confirm & publish" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(screen.getByRole("status").textContent).toContain("Publishing report");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch?.(
      jsonResponse({
        ok: true,
        report: {
          slug: "mm_publicslug",
          url: "http://localhost:3000/r/mm_publicslug",
          expiresAt: "2027-03-14T00:00:00.000Z",
          replayed: false,
        },
      }),
    );
    await screen.findByDisplayValue("http://localhost:3000/r/mm_publicslug");
  });

  it("copies the public URL", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          ok: true,
          report: {
            slug: "mm_publicslug",
            url: "http://localhost:3000/r/mm_publicslug",
            expiresAt: "2027-03-14T00:00:00.000Z",
            replayed: false,
          },
        }),
      ),
    );
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Share report" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm & publish" }));
    fireEvent.click(await screen.findByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("http://localhost:3000/r/mm_publicslug"));
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("shows a safe failure state and allows retry without breaking the panel", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { ok: false, code: "PUBLISH_FAILED", error: "Try again later.", retryable: true },
          502,
        ),
      ),
    );
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Share report" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm & publish" }));

    expect(await screen.findByText("Try again later.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText(/never includes your email/i)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Confirm & publish" }),
    ).toBeTruthy();
  });
});
