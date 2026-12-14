import type { ProviderId, ProviderMetadata } from "@/lib/types/catalog";

export const CATALOG_CHECKED_DATE = "2026-12-14";

export const PROVIDERS: Record<ProviderId, ProviderMetadata> = {
  openai: {
    id: "openai",
    displayName: "OpenAI",
    hostingPlatform: "openai-native",
    isThirdPartyHost: false,
    officialModelDocsUrl: "https://developers.openai.com/api/docs/models",
    officialPricingUrl: "https://developers.openai.com/api/docs/pricing",
    cacheDocsUrl: "https://developers.openai.com/api/docs/pricing",
    batchDocsUrl: "https://developers.openai.com/api/docs/pricing",
    activeCountExceptionNote: null,
    summaryNotes: [
      "Provider-native OpenAI API hosting.",
      "Supports prompt caching (30m and 12h write windows where confirmed) and 24h Batch API at 50% discount.",
      "Standard-tier prompts exceeding 272K input tokens trigger long-context pricing.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
  anthropic: {
    id: "anthropic",
    displayName: "Anthropic",
    hostingPlatform: "anthropic-native",
    isThirdPartyHost: false,
    officialModelDocsUrl:
      "https://platform.claude.com/docs/en/about-claude/models/overview",
    officialPricingUrl:
      "https://platform.claude.com/docs/en/about-claude/pricing",
    cacheDocsUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    batchDocsUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    activeCountExceptionNote: null,
    summaryNotes: [
      "Provider-native Anthropic Claude API hosting.",
      "Prompt caching supports 5m (1.25x) and 1h (2.0x) writes with a 512-token minimum prefix.",
      "Message Batches API provides a 50% discount and is officially stackable with prompt caching; Fast mode is unavailable in Batch.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
  google: {
    id: "google",
    displayName: "Google Gemini",
    hostingPlatform: "google-gemini-api",
    isThirdPartyHost: false,
    officialModelDocsUrl: "https://ai.google.dev/gemini-api/docs/models",
    officialPricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    cacheDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    batchDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    activeCountExceptionNote:
      "Includes 2 active GA models plus 1 preview model (gemini-3.1-pro-preview) and 1 deprecated legacy reference (gemini-2.5-pro); preview and deprecated entries are excluded from default active recommendations.",
    summaryNotes: [
      "Provider-native Google Gemini API.",
      "Output prices include thinking tokens where applicable.",
      "Per-model cache and batch numbers for these three non-deprecated entries remain null pending row-level table verification.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
  mistral: {
    id: "mistral",
    displayName: "Mistral",
    hostingPlatform: "mistral-la-plateforme",
    isThirdPartyHost: false,
    officialModelDocsUrl: "https://docs.mistral.ai/getting-started/models",
    officialPricingUrl: "https://docs.mistral.ai/inference/pricing",
    cacheDocsUrl: "https://docs.mistral.ai/inference/pricing",
    batchDocsUrl: "https://docs.mistral.ai/capabilities/batch",
    activeCountExceptionNote: null,
    summaryNotes: [
      "Provider-native La Plateforme / Mistral Studio API.",
      "Batch API provides a 50% discount on supported endpoints (/v1/chat/completions, 24h async).",
      "EU/US regional processing adds a +10% surcharge.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
  deepseek: {
    id: "deepseek",
    displayName: "DeepSeek",
    hostingPlatform: "deepseek-api",
    isThirdPartyHost: false,
    officialModelDocsUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    officialPricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    cacheDocsUrl: "https://api-docs.deepseek.com/guides/kv_cache",
    batchDocsUrl: null,
    activeCountExceptionNote:
      "Documented two-active-model exception: DeepSeek retired deepseek-chat, deepseek-reasoner, V3, and R1, leaving exactly two active production API models (deepseek-v4-pro and deepseek-flash).",
    summaryNotes: [
      "Provider-native DeepSeek API.",
      "Peak UTC hours (Mon-Fri 01:00-04:00 & 06:00-10:00 UTC excl. Chinese holidays) bill at 2x Off-Peak rates; default standard baseline uses conservative Peak rates.",
      "Automatic disk KV cache uses 64-token blocks with no separate cache-write charge; Batch API is unsupported.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
  together: {
    id: "together",
    displayName: "Together AI",
    hostingPlatform: "together-serverless",
    isThirdPartyHost: true,
    officialModelDocsUrl: "https://docs.together.ai/docs/serverless-models",
    officialPricingUrl: "https://www.together.ai/pricing",
    cacheDocsUrl: "https://www.together.ai/pricing",
    batchDocsUrl: "https://docs.together.ai/docs/batch-inference",
    activeCountExceptionNote:
      "Together AI acts strictly as a third-party inference host for open-weight models using Together AI serverless identifiers and rates. Only DeepSeek V4.1 Flash currently has fully verified standard pricing + MIT open-weight status among active entries.",
    summaryNotes: [
      "Third-party hosted serverless inference platform, not the model creator.",
      "Text LLM 24h Batch jobs execute at standard serverless token rates (0% discount); the 50% batch discount applies only to specific audio models.",
      "Pinning requests to US-only endpoints (us-api.together.ai) applies a 1.25x (+25%) geo-premium.",
    ],
    checkedAt: CATALOG_CHECKED_DATE,
  },
};

export const PROVIDER_LIST: ProviderMetadata[] = Object.values(PROVIDERS);
