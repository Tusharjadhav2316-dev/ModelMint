import { z } from "zod";

const LOCAL_SUPABASE_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

function isLocalSupabaseHostname(hostname: string): boolean {
  return LOCAL_SUPABASE_HOSTNAMES.has(hostname.toLowerCase());
}

/**
 * Supabase clients must be configured with the project root URL only
 * (e.g. https://<project>.supabase.co). Endpoint paths such as /rest/v1 or
 * /auth/v1 are appended by supabase-js itself and must be rejected here.
 * Plain http:// is accepted only for explicitly local development hosts.
 */
const SupabaseUrlSchema = z
  .string()
  .trim()
  .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL")
  .superRefine((value, ctx) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return;
    }

    const isHostedHttps = url.protocol === "https:";
    const isLocalHttp =
      url.protocol === "http:" && isLocalSupabaseHostname(url.hostname);

    if (!isHostedHttps && !isLocalHttp) {
      ctx.addIssue({
        code: "custom",
        message:
          "NEXT_PUBLIC_SUPABASE_URL must use https:// for hosted projects; http:// is only allowed for local development hosts",
      });
      return;
    }

    if (url.username || url.password) {
      ctx.addIssue({
        code: "custom",
        message: "NEXT_PUBLIC_SUPABASE_URL must not include credentials",
      });
      return;
    }

    if (url.pathname !== "/") {
      ctx.addIssue({
        code: "custom",
        message:
          "NEXT_PUBLIC_SUPABASE_URL must be the project root URL without a path (endpoint paths like /rest/v1 are not allowed)",
      });
      return;
    }

    if (url.search || url.hash) {
      ctx.addIssue({
        code: "custom",
        message:
          "NEXT_PUBLIC_SUPABASE_URL must not include query parameters or fragments",
      });
    }
  });

const PublicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: SupabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .trim()
    .min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required"),
});

const PrivilegedSupabaseEnvSchema = PublicSupabaseEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .trim()
    .min(1, "SUPABASE_SERVICE_ROLE_KEY is required"),
});

export interface PublicSupabaseConfig {
  url: string;
  anonKey: string;
}

export interface PrivilegedSupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

function formatEnvIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join(", ");
}

export function getPublicSupabaseConfig(): PublicSupabaseConfig {
  const parsed = PublicSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!parsed.success) {
    const missing = formatEnvIssues(parsed.error);
    throw new Error(
      `Supabase public configuration error (${missing}). Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.`
    );
  }

  return {
    url: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function getPrivilegedSupabaseConfig(): PrivilegedSupabaseConfig {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: privileged Supabase configuration cannot be accessed in a browser context."
    );
  }

  const parsed = PrivilegedSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    const missing = formatEnvIssues(parsed.error);
    throw new Error(
      `Supabase server configuration error (${missing}). Ensure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are configured on the server.`
    );
  }

  return {
    url: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function isSupabasePublicConfigured(): boolean {
  return PublicSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  }).success;
}

export function isSupabaseServerConfigured(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }
  return PrivilegedSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  }).success;
}
