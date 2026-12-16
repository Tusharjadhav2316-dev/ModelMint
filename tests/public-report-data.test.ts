// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/reports", () => ({
  getPublicReportBySlug: vi.fn(),
}));

import { getPublicReportBySlug } from "@/lib/db/reports";
import { getPublicAppUrl } from "@/lib/reports/appUrl";
import { getPublicReportForRoute } from "@/lib/reports/publicReport";

const mockGet = vi.mocked(getPublicReportBySlug);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getPublicReportForRoute", () => {
  it("returns null for missing reports", async () => {
    mockGet.mockResolvedValueOnce(null);
    await expect(getPublicReportForRoute("mm_missing")).resolves.toBeNull();
  });

  it("throws a generic server error without database details", async () => {
    mockGet.mockRejectedValueOnce(new Error("supabase connection detail"));
    const error = await getPublicReportForRoute("mm_slug").catch(
      (value: unknown) => value,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      "Public report is temporarily unavailable.",
    );
    expect((error as Error).message).not.toContain("supabase connection detail");
  });
});

describe("getPublicAppUrl", () => {
  it("uses the configured origin and strips paths", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://modelmint.example.com/base");
    expect(getPublicAppUrl()).toBe("https://modelmint.example.com");
  });

  it("falls back to localhost outside production", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getPublicAppUrl()).toBe("http://localhost:3000");
  });

  it("fails closed in production without a configured public URL", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "not-a-url");
    expect(() => getPublicAppUrl()).toThrow("NEXT_PUBLIC_APP_URL");
  });
});
