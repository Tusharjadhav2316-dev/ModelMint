const FALLBACK_APP_URL = "http://localhost:3000";

function normalizeAppUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export function getPublicAppUrl(): string {
  const configured =
    normalizeAppUrl(process.env.NEXT_PUBLIC_APP_URL) ??
    normalizeAppUrl(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_APP_URL or NEXT_PUBLIC_SITE_URL must be configured for public report URLs.",
    );
  }
  return FALLBACK_APP_URL;
}
