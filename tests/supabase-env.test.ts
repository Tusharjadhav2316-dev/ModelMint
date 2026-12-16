// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";

import {
  getPrivilegedSupabaseConfig,
  getPublicSupabaseConfig,
  isSupabaseServerConfigured,
} from "@/lib/supabase/env";

const originalEnv = { ...process.env };

function setEnv(url: string | undefined, extras: Record<string, string> = {}) {
  process.env = { ...originalEnv };
  if (url === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
  }
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  for (const [key, value] of Object.entries(extras)) {
    process.env[key] = value;
  }
}

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("Supabase URL validation", () => {
  it("accepts a valid hosted Supabase root URL", () => {
    setEnv("https://testproject.supabase.co");
    const config = getPublicSupabaseConfig();
    expect(config.url).toBe("https://testproject.supabase.co");
    expect(config.anonKey).toBe("test-anon-key");
  });

  it("accepts a hosted root URL with a trailing slash", () => {
    setEnv("https://testproject.supabase.co/");
    expect(() => getPublicSupabaseConfig()).not.toThrow();
  });

  it("rejects an invalid URL", () => {
    setEnv("not-a-url");
    expect(() => getPublicSupabaseConfig()).toThrow(
      /Supabase public configuration error/,
    );
  });

  it("rejects a URL ending in /rest/v1", () => {
    setEnv("https://testproject.supabase.co/rest/v1");
    expect(() => getPublicSupabaseConfig()).toThrow(
      /project root URL without a path/,
    );
  });

  it("rejects a URL ending in /auth/v1", () => {
    setEnv("https://testproject.supabase.co/auth/v1");
    expect(() => getPublicSupabaseConfig()).toThrow(
      /project root URL without a path/,
    );
  });

  it("rejects query parameters", () => {
    setEnv("https://testproject.supabase.co?apikey=secret");
    expect(() => getPublicSupabaseConfig()).toThrow(
      /must not include query parameters or fragments/,
    );
  });

  it("rejects fragments", () => {
    setEnv("https://testproject.supabase.co#section");
    expect(() => getPublicSupabaseConfig()).toThrow(
      /must not include query parameters or fragments/,
    );
  });

  it("rejects plain http for hosted projects but allows local development hosts", () => {
    setEnv("http://testproject.supabase.co");
    expect(() => getPublicSupabaseConfig()).toThrow(/must use https/);

    setEnv("http://localhost:54321");
    expect(() => getPublicSupabaseConfig()).not.toThrow();

    setEnv("http://127.0.0.1:54321");
    expect(() => getPublicSupabaseConfig()).not.toThrow();
  });

  it("rejects credentials embedded in the URL", () => {
    setEnv("https://user:pass@testproject.supabase.co");
    expect(() => getPublicSupabaseConfig()).toThrow(/must not include credentials/);
  });
});

describe("Privileged Supabase configuration", () => {
  it("returns service-role config on the server when fully configured", () => {
    setEnv("https://testproject.supabase.co");
    const config = getPrivilegedSupabaseConfig();
    expect(config.serviceRoleKey).toBe("test-service-role-key");
    expect(isSupabaseServerConfigured()).toBe(true);
  });

  it("fails privileged validation when the service-role key is missing", () => {
    setEnv("https://testproject.supabase.co");
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(() => getPrivilegedSupabaseConfig()).toThrow(
      /Supabase server configuration error/,
    );
    expect(isSupabaseServerConfigured()).toBe(false);
  });

  it("rejects privileged configuration access in a browser context", () => {
    setEnv("https://testproject.supabase.co");
    const globalWithWindow = globalThis as { window?: unknown };
    const hadWindow = "window" in globalThis;
    const previousWindow = globalWithWindow.window;
    globalWithWindow.window = {};
    try {
      expect(() => getPrivilegedSupabaseConfig()).toThrow(/browser context/);
      expect(isSupabaseServerConfigured()).toBe(false);
    } finally {
      if (hadWindow) {
        globalWithWindow.window = previousWindow;
      } else {
        delete globalWithWindow.window;
      }
    }
  });
});
