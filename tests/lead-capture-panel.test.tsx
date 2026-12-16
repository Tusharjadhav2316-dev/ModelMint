// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LeadCapturePanel } from "@/components/analyze/LeadCapturePanel";

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("Work email"), {
    target: { value: "person@company.io" },
  });
  fireEvent.change(screen.getByLabelText("Company name"), {
    target: { value: "Acme Inc." },
  });
  fireEvent.change(screen.getByLabelText("Role"), {
    target: { value: "Engineering lead" },
  });
  fireEvent.change(screen.getByLabelText("Monthly AI spend"), {
    target: { value: "500_2000" },
  });
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: /I agree that ModelMint may contact me/i,
    }),
  );
}

function okResponse(emailStatus: "sent" | "failed" | "unavailable" = "sent") {
  return new Response(
    JSON.stringify({
      ok: true,
      leadStatus: "saved",
      emailStatus,
      replayed: false,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("LeadCapturePanel", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders required fields with no preselected spend band", () => {
    render(<LeadCapturePanel />);

    expect(screen.getByLabelText("Work email")).toBeTruthy();
    expect(screen.getByLabelText("Company name")).toBeTruthy();
    expect(screen.getByLabelText("Role")).toBeTruthy();
    const spend = screen.getByLabelText("Monthly AI spend") as HTMLSelectElement;
    expect(spend.value).toBe("");
    expect(
      screen.getByText(/Let's make your AI spend more efficient/i),
    ).toBeTruthy();
  });

  it("requires consent before submitting", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<LeadCapturePanel />);
    fillValidForm();
    // Uncheck consent after filling
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /I agree that ModelMint may contact me/i,
      }),
    );

    // Bypass native constraint validation to exercise the in-handler consent guard
    const form = document.querySelector("form");
    expect(form).toBeTruthy();
    fireEvent.submit(form as HTMLFormElement);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("contact you");
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits a valid lead and shows the sent-email success state", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(okResponse("sent"));
    render(<LeadCapturePanel reportSlug="mm_publicslug12345" intent="report_email" />);
    fillValidForm();

    fireEvent.click(screen.getByRole("button", { name: /Request follow-up/i }));

    await waitFor(() => {
      expect(screen.getByText("Thanks — we have your details")).toBeTruthy();
    });
    expect(screen.getByText(/confirmation email is on its way/i)).toBeTruthy();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/leads");
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(payload.email).toBe("person@company.io");
    expect(payload.company).toBe("Acme Inc.");
    expect(payload.role).toBe("Engineering lead");
    expect(payload.monthlySpendBand).toBe("500_2000");
    expect(payload.consent).toBe(true);
    expect(payload.reportSlug).toBe("mm_publicslug12345");
    expect(typeof payload.idempotencyKey).toBe("string");
  });

  it("shows the unavailable-email message when confirmation cannot be sent", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(okResponse("unavailable"));
    render(<LeadCapturePanel />);
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Request follow-up/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Email confirmation is currently unavailable/i),
      ).toBeTruthy();
    });
  });

  it("keeps field values and allows retry after an API failure", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          code: "LEAD_SAVE_FAILED",
          error: "Your details could not be saved. Please try again.",
          retryable: true,
        }),
        { status: 502, headers: { "Content-Type": "application/json" } },
      ),
    );
    fetchMock.mockResolvedValueOnce(okResponse("sent"));

    render(<LeadCapturePanel />);
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: /Request follow-up/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
    expect((screen.getByLabelText("Work email") as HTMLInputElement).value).toBe(
      "person@company.io",
    );

    fireEvent.click(screen.getByRole("button", { name: /Request follow-up/i }));
    await waitFor(() => {
      expect(screen.getByText("Thanks — we have your details")).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondPayload = JSON.parse(
      String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body),
    ) as Record<string, unknown>;
    expect(secondPayload.idempotencyKey).toBe(
      JSON.parse(
        String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body),
      ).idempotencyKey,
    );
  });

  it("prevents duplicate submissions while a request is in flight", async () => {
    const fetchMock = vi.mocked(fetch);
    let resolveFetch: ((value: Response) => void) | undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<LeadCapturePanel />);
    fillValidForm();
    const submit = screen.getByRole("button", {
      name: /Request follow-up/i,
    }) as HTMLButtonElement;

    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    resolveFetch?.(okResponse("sent"));
    await waitFor(() => {
      expect(screen.getByText("Thanks — we have your details")).toBeTruthy();
    });
  });
});
