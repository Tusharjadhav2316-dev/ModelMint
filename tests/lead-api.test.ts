// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/env", () => ({
  isSupabaseServerConfigured: vi.fn(() => true),
}));
vi.mock("@/lib/db/leads", () => ({
  createPrivateLead: vi.fn(),
  updateLeadEmailStatus: vi.fn(),
}));
vi.mock("@/lib/db/reports", () => ({
  getPublicReportBySlug: vi.fn(),
}));
vi.mock("@/lib/email/resend", () => ({
  sendLeadAcknowledgementEmail: vi.fn(),
}));

import { POST } from "@/app/api/leads/route";
import { createPrivateLead, updateLeadEmailStatus } from "@/lib/db/leads";
import { getPublicReportBySlug } from "@/lib/db/reports";
import { sendLeadAcknowledgementEmail } from "@/lib/email/resend";
import { clearInMemoryRateLimitsForTests } from "@/lib/security/rateLimit";
import type { Lead } from "@/lib/types/database";

const mockCreate = vi.mocked(createPrivateLead);
const mockUpdateStatus = vi.mocked(updateLeadEmailStatus);
const mockGetReport = vi.mocked(getPublicReportBySlug);
const mockSendEmail = vi.mocked(sendLeadAcknowledgementEmail);

const IDEMPOTENCY_KEY = "323e4567-e89b-42d3-a456-426614174000";
const REPORT_ID = "423e4567-e89b-42d3-a456-426614174000";
const REPORT_SLUG = "mm_publicslug12345";

function lead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "523e4567-e89b-42d3-a456-426614174000",
    reportId: null,
    idempotencyKey: IDEMPOTENCY_KEY,
    email: "person@company.io",
    company: "Acme Inc.",
    role: "Engineering lead",
    monthlySpendBand: "500_2000",
    intent: "report_email",
    consent: true,
    emailStatus: "not_requested",
    createdAt: "2026-12-17T00:00:00.000Z",
    ...overrides,
  };
}

function body(overrides: Record<string, unknown> = {}) {
  return {
    email: "Person@Company.io",
    company: "Acme Inc.",
    role: "Engineering lead",
    monthlySpendBand: "500_2000",
    intent: "report_email",
    consent: true,
    idempotencyKey: IDEMPOTENCY_KEY,
    ...overrides,
  };
}

function request(payload: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
}

describe("POST /api/leads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearInMemoryRateLimitsForTests();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    mockCreate.mockResolvedValue({ lead: lead(), replayed: false });
    mockUpdateStatus.mockResolvedValue(undefined);
    mockGetReport.mockResolvedValue(null);
    mockSendEmail.mockResolvedValue("sent");
  });

  it("saves a valid lead, lowercases email, sends email, and records status", async () => {
    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json).toEqual({
      ok: true,
      leadStatus: "saved",
      emailStatus: "sent",
      replayed: false,
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const input = mockCreate.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(input.email).toBe("person@company.io");
    expect(input.reportId).toBeNull();
    expect(input.monthlySpendBand).toBe("500_2000");
    expect(input.consent).toBe(true);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    expect(mockUpdateStatus).toHaveBeenCalledWith(
      "523e4567-e89b-42d3-a456-426614174000",
      "sent",
    );
  });

  it("associates a lead with a resolved public report id only", async () => {
    mockGetReport.mockResolvedValueOnce({
      id: REPORT_ID,
      slug: REPORT_SLUG,
      publicSnapshot: {} as never,
      createdAt: "2026-12-17T00:00:00.000Z",
      expiresAt: "2027-03-17T00:00:00.000Z",
    });

    const response = await POST(request(body({ reportSlug: REPORT_SLUG })));
    expect(response.status).toBe(200);
    expect(mockGetReport).toHaveBeenCalledWith(REPORT_SLUG);
    const input = mockCreate.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(input.reportId).toBe(REPORT_ID);
    expect(input).not.toHaveProperty("reportSlug");
  });

  it("rejects a well-formed slug that does not resolve to a public report", async () => {
    const response = await POST(request(body({ reportSlug: REPORT_SLUG })));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.code).toBe("INVALID_REQUEST");
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it("rejects malformed report slugs before lookup", async () => {
    const response = await POST(request(body({ reportSlug: "bad/slug" })));
    expect(response.status).toBe(400);
    expect(mockGetReport).not.toHaveBeenCalled();
  });

  it("rejects invalid email, missing fields, bad spend band, and unknown keys", async () => {
    for (const payload of [
      body({ email: "not-an-email" }),
      body({ email: "ab@" }),
      body({ company: "" }),
      body({ role: "   " }),
      body({ monthlySpendBand: "under_5000" }),
      body({ monthlySpendBand: undefined }),
      body({ consent: false }),
      body({ idempotencyKey: "not-a-uuid" }),
      body({ reportId: REPORT_ID }),
      body({ emailStatus: "sent" }),
      body({ unexpected: { nested: true } }),
    ]) {
      clearInMemoryRateLimitsForTests();
      const response = await POST(request(payload));
      expect(response.status).toBe(400);
    }
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies", async () => {
    const response = await POST(
      request(body(), { "content-length": String(2_000_000) }),
    );
    expect(response.status).toBe(413);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns a generic error when persistence fails", async () => {
    mockCreate.mockRejectedValueOnce(new Error("db internal detail"));
    const response = await POST(request(body()));
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).not.toContain("db internal detail");
    expect(JSON.parse(text).code).toBe("LEAD_SAVE_FAILED");
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it("preserves the saved lead and reports unavailable when Resend is not configured", async () => {
    mockSendEmail.mockResolvedValueOnce("unavailable");
    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.emailStatus).toBe("unavailable");
    expect(mockUpdateStatus).not.toHaveBeenCalled();
  });

  it("preserves the saved lead and records failure when Resend fails", async () => {
    mockSendEmail.mockResolvedValueOnce("failed");
    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.emailStatus).toBe("failed");
    expect(mockUpdateStatus).toHaveBeenCalledWith(
      "523e4567-e89b-42d3-a456-426614174000",
      "failed",
    );
  });

  it("does not resend email for an idempotent replay", async () => {
    mockCreate.mockResolvedValueOnce({
      lead: lead({ emailStatus: "sent" }),
      replayed: true,
    });

    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.replayed).toBe(true);
    expect(json.emailStatus).toBe("sent");
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it("still succeeds when the email-status update fails", async () => {
    mockUpdateStatus.mockRejectedValueOnce(new Error("update failed"));
    const response = await POST(request(body()));
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.emailStatus).toBe("sent");
  });

  it("rate limits repeated submissions per IP", async () => {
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
