# ModelMint — Official Pricing Sources & Verification Ledger

**Date checked:** `2026-12-14`  
**Currency & unit:** All token prices are in **USD per 1,000,000 (1M) tokens**, with input and output rates tracked separately.  
**Catalog Entry Reconciliation:** `16 active` (`15` with verified standard pricing + `1` with unverified/`null` standard pricing) `+ 1 preview` (`gemini-3.1-pro-preview`) `+ 3 deprecated` (`gemini-2.5-pro`, `meta-llama/Llama-3.3-70B-Instruct-Turbo`, `deepseek-ai/DeepSeek-V4-Pro-0813`) `+ 0 retired` = **`20 distinct documented entries`**. Deprecated entries are retained strictly as legacy/transitioned references and are never eligible for recommendations.

---

## A. Verification Methodology

1. **Primary Sources Only**: Every price marked **verified** in this document was observed directly from the provider's official documentation or pricing pages. Third-party aggregators (`litellm.ai`, `deploybase.ai`, `futureagi.com`, etc.) were **never** used as authoritative pricing sources.
2. **Independent Property Verification**: Each property—model API ID, lifecycle status, standard input/output prices, cached input, cache write/TTL, batch discount, and context window—is verified independently. A verified standard price never implies caching or batch support.
3. **Explicit Null / Unknown States**:
   - `verified`: Directly confirmed on an official provider source checked on `2026-12-14`.
   - `unverified`: Referenced generally (or only seen on secondary sources) without direct primary-table confirmation for that exact model/property; represented as `null` in code.
   - `unavailable` / `unsupported`: Explicitly not offered or omitted from the provider's official documentation; represented as `null` in code.
   - **`null` never means free (`$0.00`)**—it means unknown, unsupported, or unavailable and is excluded from verified savings calculations.
4. **Separate Hosting & Licensing Attribution**: Native provider APIs are strictly separated from hosted open-weight inference via **Together AI**, which uses Together AI's own serverless model identifiers, rates, and batch rules.

---

## B. Provider-by-Provider Pricing Tables

### 1. OpenAI (Provider-Native)

| Model Display Name | Exact API ID | Lifecycle | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **GPT-6.3 Astra** | `gpt-6.3-astra` | `active` | `$8.00` | `$40.00` | `$0.40` | `$10.00` (30m) | `50%` (24h Batch: `$4.00`/`$20.00`, cached `$0.20`, 30m write `$5.00`, 12h write `$10.00`) | `1,050,000` (`922K` max in, `128K` max out) | `>272K` input triggers long-context (`$16.00` in, `$0.80` cached, `$60.00` out); Fast mode `2x` (`$16.00`/`$80.00`); async background 2h (`30%` off) / 8h (`40%` off) | Standard 12h write unconfirmed directly (`$20.00` not assumed without direct check; 30m `$10.00` & Batch 12h `$10.00` verified) | [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) <br> [OpenAI Models](https://developers.openai.com/api/docs/models) |
| **GPT-6.2 Sol** | `gpt-6.2-sol` | `active` | `$2.00` | `$10.00` | `$0.10` | `$2.50` (30m) / `$5.00` (12h) | `50%` (24h Batch: `$1.00`/`$5.00`, cached `$0.05`, 30m write `$1.25`, 12h write `$2.50`) | `1,050,000` (`922K` max in, `128K` max out) | Long-context (`>272K`) threshold applies on OpenAI standard tier; exact Sol long-context multiplier `unverified` (`null`) | Identity, context, standard, cache, and batch verified | [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) <br> [OpenAI Models](https://developers.openai.com/api/docs/models) |
| **GPT-6 Luna** | `gpt-6-luna` | `active` | `$0.10` | `$0.50` | `$0.01` | `$0.125` (30m) / `$0.25` (12h) | `50%` (24h Batch: `$0.05`/`$0.25`, cached `$0.005`, 30m write `$0.0625`, 12h write `$0.125`) | `1,050,000` (`128K` max out) | Long-context / background rules unconfirmed specifically for Luna | Max input token cap not explicitly confirmed (context `1.05M`, max output `128K` verified) | [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) <br> [OpenAI Models](https://developers.openai.com/api/docs/models) |

---

### 2. Anthropic (Provider-Native)

| Model Display Name | Exact API ID | Lifecycle | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **Claude Opus 5.5** | `claude-opus-5-5` | `active` | `$4.00` | `$20.00` | `$0.20` (`0.05x`) | 5m TTL: `$5.00` (`1.25x`) <br> 1h TTL: `$8.00` (`2.0x`) | `50%` (`$2.00`/`$10.00`; stackable with prompt caching) | `1,000,000` (`128K` max out) | Minimum cacheable prefix: `512` tokens; Fast mode unavailable in Batch API | All fields verified on official Claude docs | [Claude Pricing](https://platform.claude.com/docs/en/about-claude/pricing) <br> [Claude Models](https://platform.claude.com/docs/en/about-claude/models/overview) |
| **Claude Sonnet 5.5** | `claude-sonnet-5-5` | `active` | `$2.00` | `$10.00` | `$0.10` (`0.05x`) | 5m TTL: `$2.50` (`1.25x`) <br> 1h TTL: `$4.00` (`2.0x`) | `50%` (`$1.00`/`$5.00`; stackable with prompt caching) | `1,000,000` (`128K` max out) | Minimum cacheable prefix: `512` tokens; Fast mode unavailable in Batch API | All fields verified on official Claude docs | [Claude Pricing](https://platform.claude.com/docs/en/about-claude/pricing) <br> [Claude Models](https://platform.claude.com/docs/en/about-claude/models/overview) |
| **Claude Haiku 5.5** | `claude-haiku-5-5` | `active` | `$0.10` ($\le 100\text{K}$) <br> `$0.50` ($> 100\text{K}$) | `$0.50` ($\le 100\text{K}$) <br> `$2.50` ($> 100\text{K}$) | `$0.01` ($\le 100\text{K}$) <br> `$0.05` ($> 100\text{K}$) | 5m TTL: `1.25x` (`$0.125` / `$0.625`) <br> 1h TTL: `2.0x` (`$0.20` / `$1.00`) | `50%` (`$0.05`/`$0.25` $\le 100\text{K}$; `$0.25`/`$1.25` $> 100\text{K}$; stackable) | `1,000,000` (`128K` max out) | Prompt length threshold (`<= 100K` vs `> 100K` total prompt incl. cache reads/writes); min prefix: `512` tokens | All fields verified; default baseline must respect `>100K` prompt-length threshold | [Claude Pricing](https://platform.claude.com/docs/en/about-claude/pricing) <br> [Claude Models](https://platform.claude.com/docs/en/about-claude/models/overview) |

---

### 3. Google Gemini (Provider-Native)

| Model Display Name | Exact API ID | Lifecycle | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **Gemini 3.1 Pro Preview** | `gemini-3.1-pro-preview` | `preview` | `$2.00` ($\le 200\text{K}$) <br> `$4.00` ($> 200\text{K}$) | `$12.00` ($\le 200\text{K}$) <br> `$18.00` ($> 200\text{K}$) | `null` *(unverified)* | `null` *(unverified)* | `null` *(unverified)* | `1,048,576` (`65,536` max out) | `>200K` prompt threshold applies full-request higher tier; output includes thinking tokens | Preview status; general Gemini paid Batch (`50%`) & cache storage (`~$0.50–$1.00/1M/hr`) documented, but per-model rates kept `null` until directly verified | [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing) <br> [Gemini Models](https://ai.google.dev/gemini-api/docs/models) |
| **Gemini 3.8 Flash** | `gemini-3.8-flash` | `active` | `$0.75` *(intro $\le$ `2026-12-31`)* <br> `$1.50` *(std from `2027-01-01`)* | `$3.75` *(intro $\le$ `2026-12-31`)* <br> `$7.50` *(std from `2027-01-01`)* | `null` *(unverified)* | `null` *(unverified)* | `null` *(unverified)* | `1,048,576` (`65,536` max out) | Introductory rate expires `2026-12-31`; standard rate takes effect `2027-01-01`; output includes thinking tokens | Gemini 4 implicit 95% read & `2027-01-12` 1.25x write rule documented separately for Gemini 4, not assumed for 3.8 Flash | [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing) <br> [Gemini Models](https://ai.google.dev/gemini-api/docs/models) |
| **Gemini 3.5 Flash-Lite** | `gemini-3.5-flash-lite` | `active` | `$0.30` | `$2.50` | `null` *(unverified)* | `null` *(unverified)* | `null` *(unverified)* | `1,048,576` (`65,536` max out) | Output includes thinking tokens; applies uniformly across text/image/video/audio | Per-model cache/batch numbers kept `null` until directly verified on model pricing row | [Gemini Pricing](https://ai.google.dev/gemini-api/docs/pricing) <br> [Gemini Models](https://ai.google.dev/gemini-api/docs/models) |
| **Gemini 2.5 Pro** *(Legacy Reference Only)* | `gemini-2.5-pro` | `deprecated` | `null` *(unavailable)* | `null` *(unavailable)* | `null` *(unavailable)* | `null` *(unavailable)* | `null` *(unavailable)* | `null` *(unverified)* | Removed from AI Studio picker; legacy baseline only, **never recommended** | Deprecation noted on `ai.google.dev`; historical `$1.25/$10.00` prices & `2026-12-01` auto-routing appeared only on secondary sites and are **omitted** | [Gemini Deprecations](https://ai.google.dev/gemini-api/docs/deprecations) |

---

### 4. Mistral (Provider-Native — La Plateforme / Mistral Studio)

| Model Display Name | Exact API ID | Lifecycle | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **Mistral Large 4** | `mistral-large-4` *(alias: `mistral-large-latest`)* | `active` | `$0.70` | `$2.10` | `$0.07` | `null` *(not documented)* | `50%` (`$0.35` / `$1.05`; 24h async via `/v1/chat/completions`) | `1,048,576` | EU/US regional processing adds `+10%` | Batch applies across Mistral models on supported endpoints; cache+batch stacking `unknown` | [Mistral Pricing](https://docs.mistral.ai/inference/pricing) <br> [Mistral Models](https://docs.mistral.ai/getting-started/models) <br> [Mistral Batch](https://docs.mistral.ai/capabilities/batch) |
| **Mistral Small 4** | `mistral-small-2603` *(alias: `mistral-small-latest`)* | `active` | `$0.15` | `$0.60` | `null` *(not listed/supported)* | `null` *(not supported)* | `50%` (`$0.075` / `$0.30`; 24h async via `/v1/chat/completions`) | `262,144` | EU/US regional processing adds `+10%` | Official pricing table explicitly lists `—` (not supported) for cached input | [Mistral Pricing](https://docs.mistral.ai/inference/pricing) <br> [Mistral Models](https://docs.mistral.ai/getting-started/models) <br> [Mistral Batch](https://docs.mistral.ai/capabilities/batch) |
| **Ministral 3 8B** | `ministral-8b-2512` *(alias: `ministral-8b-latest`)* | `active` | `$0.15` | `$0.15` | `null` *(not listed/supported)* | `null` *(not supported)* | `50%` (`$0.075` / `$0.075`; 24h async via `/v1/chat/completions`) | `262,144` | EU/US regional processing adds `+10%` | Official pricing table explicitly lists `—` for cached input (`ministral-3b-2512` at `$0.10/$0.10` & `131K` also exists) | [Mistral Pricing](https://docs.mistral.ai/inference/pricing) <br> [Mistral Models](https://docs.mistral.ai/getting-started/models) <br> [Mistral Batch](https://docs.mistral.ai/capabilities/batch) |

*(Note: **Codestral** [`codestral-2508`] is excluded from active catalog entries because it is scheduled for retirement on `2026-12-31`.)*

---

### 5. DeepSeek (Provider-Native — Two-Active-Model Exception)

> **Official Lineup Exception:** DeepSeek retired `deepseek-chat`, `deepseek-reasoner`, V3, and R1, streamlining its production API to **two active models** (`deepseek-v4-pro` and `deepseek-flash`). Pre-retirement historical pricing for `deepseek-reasoner` is no longer published on `api-docs.deepseek.com` and is omitted rather than fabricated.

| Model Display Name | Exact API ID | Lifecycle | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **DeepSeek V4 Pro** | `deepseek-v4-pro` *(version: `DeepSeek-V4-Pro-0813`)* | `active` | Peak: `$1.32` <br> Off-Peak: `$0.66` | Peak: `$3.96` <br> Off-Peak: `$1.98` | Peak Hit: `$0.044` <br> Off-Peak Hit: `$0.022` | `null` *(no separate write fee)* | `null` *(unsupported)* | `1,000,000` (`384K` max out) | **Peak:** Mon–Fri `01:00–04:00` & `06:00–10:00 UTC` (excl. Chinese holidays). **Off-Peak:** `50%` off Peak. **KV Cache:** automatic disk cache, `64`-token min block | Supports thinking & non-thinking modes; no vision; no Batch API documented | [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing) <br> [DeepSeek KV Cache](https://api-docs.deepseek.com/guides/kv_cache) |
| **DeepSeek Flash** | `deepseek-flash` *(version: `DeepSeek-V4.1-Flash-1017`)* | `active` | Peak: `$0.30` <br> Off-Peak: `$0.15` | Peak: `$1.20` <br> Off-Peak: `$0.60` | Peak Hit: `$0.006` <br> Off-Peak Hit: `$0.003` | `null` *(no separate write fee)* | `null` *(unsupported)* | `1,000,000` (`384K` max out) | Same Peak / Off-Peak UTC schedule and automatic `64`-token KV cache unit | Supports thinking/non-thinking & vision; no Batch API documented | [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing) <br> [DeepSeek KV Cache](https://api-docs.deepseek.com/guides/kv_cache) |

---

### 6. Together AI (Hosted Open-Weight Serverless Inference)

> **Together AI Batch Rule:** Per official Together AI Batch Inference docs, `/v1/chat/completions` batch jobs execute asynchronously (24h window) **at standard serverless token rates**—Together AI's `50%` batch discount applies **only** to `openai/whisper-large-v3` and `nvidia/parakeet-tdt-0.6b-v3`, **not** to text LLMs.  
> **Regional Rule:** Pinning requests to US-only endpoints (`us-api.together.ai`) applies a **`1.25x` (`+25%`)** geo-premium across input, cached input, and output tokens.

| Model Display Name | Exact Together API ID | Lifecycle | Open-Weight Status | Input / 1M | Output / 1M | Cached Input / 1M | Cache Write / 1M | Batch Discount | Context Window | Conditional Pricing | Verification Notes | Official Source URL |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **DeepSeek V4.1 Flash (Together)** | `deepseek-ai/DeepSeek-V4.1-Flash` *(snapshot: `...-1017`)* | `active` | Yes — MIT License ([Hugging Face Hub](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)) | `$0.30` | `$1.20` | `$0.006` | `null` *(not documented)* | `null` *(0% discount; bills at standard serverless rate)* | `1,000,000` | US-only routing adds `1.25x`; `spot` (`$0.20`/`$0.80`, cached `$0.004`) and `fast` *(separate accelerated variant; unverified/excluded from standard table)* exist | Primary verified hosted open-weight anchor; MIT license verified independently on Hugging Face Hub | [Together Pricing](https://www.together.ai/pricing) <br> [Together Serverless](https://docs.together.ai/docs/serverless-models) <br> [Together Batch](https://docs.together.ai/docs/batch-inference) <br> [HF MIT License](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) |
| **Qwen3.5 9B (Together)** | `Qwen/Qwen3.5-9B` | `active` | `unverified` *(exact license unverified)* | `$0.17` | `$0.25` | `null` *(unverified)* | `null` *(unverified)* | `null` *(0% discount; standard rate)* | `262,144` | US-only routing adds `1.25x` | Exact serverless price & context verified on Together AI; cache & exact license note kept unverified | [Together Pricing](https://www.together.ai/pricing) <br> [Together Serverless](https://docs.together.ai/docs/serverless-models) |
| **Meta Llama 3.3 70B Instruct (Together)** | `meta-llama/Llama-3.3-70B-Instruct-Turbo` *(also `meta-llama/Llama-3.3-70B-Instruct`)* | `deprecated` *(transitioning toward dedicated)* | Yes (Llama 3.3 Community License) | `$1.04` | `$1.04` | `null` *(unverified)* | `null` *(unverified)* | `null` *(0% discount / dedicated excluded)* | `128,000` | Together AI notes older serverless Turbo endpoints for Llama 3.3 70B are transitioning to dedicated hosting; US-only `+25%` | Excluded from active new-workload recommendations due to serverless deprecation/transition notice | [Together Pricing](https://www.together.ai/pricing) <br> [Together Serverless](https://docs.together.ai/docs/serverless-models) |
| **Meta Llama 3.1 8B Instruct (Together)** | `meta-llama/Llama-3.1-8B-Instruct` | `active` *(ID listed)* | Yes (Llama 3.1 Community License) | `null` *(unverified)* | `null` *(unverified)* | `null` *(unverified)* | `null` *(unverified)* | `null` *(0% discount; standard rate)* | `128,000` *(unverified primary)* | US-only routing `+25%` if active | Identity confirmed on `docs.together.ai`; `$0.10–$0.20` seen only on secondary sites (`litellm.ai`, `deploybase.ai`) so price stays `null` | [Together Serverless](https://docs.together.ai/docs/serverless-models) |
| **DeepSeek V4 Pro (Together)** | `deepseek-ai/DeepSeek-V4-Pro-0813` | `deprecated` *(off multi-tenant serverless)* | Yes (MIT) | `null` *(conflict: `$1.32` vs `$1.74`)* | `null` *(conflict: `$3.96` vs `$3.48`)* | `null` *(conflict: `$0.13` vs `$0.20`)* | `null` | `null` | `1,000,000` | Transitioned off multi-tenant serverless toward dedicated endpoints (`DeepSeek-V4.1-Flash-1017` recommended) | Two official Together pages differed (`$1.32/$3.96/$0.13` vs `$1.74/$3.48/$0.20`) and serverless status is transitioned; marked `deprecated` & price `null` | [Together Serverless](https://docs.together.ai/docs/serverless-models) <br> [Together Pricing](https://www.together.ai/pricing) |

---

## C. Conditional Pricing Summary (Machine-Readable Requirements)

ModelMint's Phase 3 TypeScript pricing structures must model these six conditional axes explicitly instead of flattening them into one scalar:

1. **Context-Length Thresholds**:
   - OpenAI `gpt-6.3-astra`: `<= 272K` vs `> 272K` input tokens (full-request escalation).
   - Anthropic `claude-haiku-5-5`: `<= 100K` vs `> 100K` total prompt tokens (including cache tokens).
   - Google `gemini-3.1-pro-preview`: `<= 200K` vs `> 200K` prompt tokens (full-request escalation).
2. **Peak / Off-Peak UTC Windows**:
   - DeepSeek (`deepseek-v4-pro`, `deepseek-flash`): Peak (`01:00–04:00` and `06:00–10:00 UTC` Mon–Fri excl. Chinese holidays) is `2x` Off-Peak. Standard baseline calculations must **never** silently default to Off-Peak rates.
3. **Effective Dates & Promotional Pricing**:
   - Google `gemini-3.8-flash`: `$0.75 / $3.75` promotional window ends `2026-12-31`, transitioning to `$1.50 / $7.50` on `2027-01-01`.
   - Google Gemini 4 cache-write pricing policy (`1.25x`) takes effect `2027-01-12` (documented context for Gemini timeline).
4. **Regional Modifiers**:
   - Mistral EU/US jurisdictional endpoints add `+10%`.
   - Together AI US-only compliance (`us-api.together.ai`) adds `1.25x` (`+25%`).
5. **Cache Read / Write Mechanics**:
   - OpenAI: 30m / 12h cache-write rates + discounted cached reads.
   - Anthropic: `1.25x` (5m) and `2.0x` (1h) write multipliers, `512`-token minimum prefix, stackable with 50% Batch discount.
   - DeepSeek: automatic disk KV cache (`64`-token block), no write fee, distinct hit vs miss input rates.
   - Mistral: cached input verified on `Mistral Large 4` (`$0.07`), unsupported on `Mistral Small 4` and `Ministral 3 8B`.
6. **Batch Pricing & Stacking Rules**:
   - OpenAI: `50%` off 24h Batch (also 2h `30%` / 8h `40%` async background windows).
   - Anthropic: `50%` off Message Batches API, explicitly stackable with prompt caching.
   - Mistral: `50%` off Batch API across models on `/v1/chat/completions` & supported endpoints; cache+batch stacking `unknown`.
   - DeepSeek: `unsupported` (`null`).
   - Together AI: `0%` discount for text LLMs (24h batch bills at standard serverless rates).

---

## D. Known Gaps & Factual Conflicts

1. **Unverified Standard Pricing**: `meta-llama/Llama-3.1-8B-Instruct` on Together AI (only secondary aggregator pricing found; kept `null`).
2. **Primary Price Conflict (`DeepSeek-V4-Pro-0813` on Together AI)**: One Together AI page cited `$1.32/$3.96` (`$0.13` cached) while another cited `$1.74/$3.48` (`$0.20` cached), alongside a notice transitioning it off multi-tenant serverless; price kept `null` and lifecycle marked `deprecated`.
3. **Unverified Per-Model Cache / Batch Numbers**:
   - Google `gemini-3.1-pro-preview`, `gemini-3.8-flash`, and `gemini-3.5-flash-lite` exact per-model cache read, cache write, and batch numbers remain `null` pending row-level verification on `ai.google.dev/gemini-api/docs/pricing`.
   - OpenAI `gpt-6.2-sol` long-context (`>272K`) escalation rate and `gpt-6.3-astra` standard 12h write rate remain `unverified` (`null`).
   - Together AI `Qwen/Qwen3.5-9B` prompt caching support and exact open-weight license string remain `unverified`.
4. **Legacy Historical Pricing Unavailable**: Primary pages for `gemini-2.5-pro` (`deprecated`) and `deepseek-reasoner` (`retired`) do not publish verified historical rate cards (`null` / omitted).

---

## E. Catalog Limitations

1. **DeepSeek Two-Active-Model Exception**: DeepSeek genuinely offers only **two active API models** (`deepseek-v4-pro` and `deepseek-flash`). ModelMint records this exception explicitly rather than fabricating a third model.
2. **Together AI Hosting Distinction**: Together AI is an inference host, not the original creator of DeepSeek, Qwen, or Llama weights. Catalog entries must preserve Together AI's exact model strings and billing rules (`0%` LLM batch discount, `1.25x` US-geo premium).
3. **Open-Weight vs. Proprietary**: Open-weight status (MIT license verified independently for [DeepSeek-V4.1-Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) / Llama Community License) never implies zero API cost; hosted serverless inference is billed per token, while proprietary passthrough models on Together AI (such as `Qwen4-Max`) are excluded from open-weight claims.
4. **Preview & Legacy Boundaries**: `gemini-3.1-pro-preview` is strictly labeled `preview` (distinct from `active`). Deprecated/retired models (`gemini-2.5-pro`, `Llama-3.3-70B-Instruct-Turbo`, `DeepSeek-V4-Pro-0813`, `Codestral`) must **never** be recommended for new workloads.
