# ModelMint — Architecture Overview

> **Status:** Current as of commit `4423062` (2026-12-17). Catalog, cost engine, workload editor, Gemini intake, results dashboard, public shareable reports, lead capture with Resend acknowledgement, hardened Supabase env validation, and GitHub Actions CI (remote run green) are implemented. Cloud migration parity, live PostgreSQL integration tests, deployment, and full browser E2E verification remain pending.

---

## 1. Product Overview

**ModelMint** is an LLM Cost Intelligence Platform that helps developers, founders, and engineering teams measure current LLM API spending, enforce task-specific model quality requirements, and identify deterministic cost optimizations across providers.

---

## 2. Technology Stack

| Layer | Technology | Status |
| :--- | :--- | :--- |
| Framework | Next.js 16.5.1 (App Router, Cache Components, `src/` directory) | **Implemented** |
| UI & Styling | React 19, TypeScript, Tailwind CSS v4, CSS variables | **Implemented** |
| Icons & Typography | `lucide-react`, `next/font/local` (`Plus Jakarta Sans`, `JetBrains Mono`) | **Implemented** |
| Testing & Linting | Vitest, React Testing Library, ESLint (`eslint-config-next`) | **Implemented** |
| Database & Validation | Supabase PostgreSQL (`@supabase/supabase-js`, `zod`, `server-only`, SQL migrations + RLS + atomic RPCs) | **Implemented (cloud apply unverified)** |
| AI Intake | Google Gemini API (server-side structured JSON extraction) | **Implemented** |
| Rate Limiting | Upstash Redis fixed-window with per-instance in-memory fallback | **Implemented** |
| Email | Resend transactional API via server-side `fetch` (no SDK) | **Implemented** |
| Bot Protection | Cloudflare Turnstile env vars documented | **Configured only — not wired into routes** |
| Charts | Custom SVG/CSS breakdown chart (no chart library) | **Implemented** |
| Hosting & CI | Vercel (planned), GitHub Actions CI (`ci.yml`) | **CI Implemented; deployment pending** |

---

## 3. Application Routes

| Route | Purpose | Status |
| :--- | :--- | :--- |
| `/` | Server-rendered landing page with CSS 3D hero visual | **Implemented** |
| `/analyze` | Workload editor, Gemini intake review, assumptions controls, results dashboard | **Implemented** |
| `/r/[slug]` | Public shareable optimization report (dynamic, per-request) | **Implemented** |
| `/r/[slug]/opengraph-image` | Dynamic OG image rendered from public snapshot fields | **Implemented** |
| `/not-found` | Shared not-found page (invalid/expired reports) | **Implemented** |
| `POST /api/workload/parse` | Gemini workload extraction with budget reservation/settlement and IP rate limit | **Implemented** |
| `POST /api/reports/publish` | Consent-gated idempotent public report publishing, IP rate limited | **Implemented** |
| `POST /api/leads` | Lead capture, optional report association, Resend acknowledgement | **Implemented** |

Not implemented (do not assume): `/api/extract`, `/api/reports` (GET), `/api/alerts`, `/api/health`.

---

## 4. Architecture

### Model catalog
`src/lib/catalog/` contains verified pricing records, provider definitions, model quality tiers, and validation for six providers. Catalog version `2026-12-14` is stamped into published report snapshots.

### Deterministic cost engine
`src/lib/engine/costEngine.ts` is pure TypeScript (no React/DOM/DB). It applies quality-floor filtering, model downgrade, quality-aware routing split, prompt caching, and 24h batch levers, and enforces the accounting invariant `baseline − optimized ≡ Σ marginal levers`. It produces `complete`, `partial`, or `unavailable` portfolio statuses; promotional CTAs are suppressed unless the portfolio is complete.

### Workload editor & persistence
`WorkloadAnalyzer` manages multi-workload drafts with `localStorage` persistence (`src/lib/workload/storage.ts`), field-level validation, duplicate/remove/reorder, and an assumptions panel (evaluation date, routing split, cache hit share, write TTL) with re-run support.

### Gemini intake
`src/lib/ai/` implements structured extraction (`geminiExtractor.ts`, `extractionPrompt.ts`, `geminiConfig.ts`). `POST /api/workload/parse` enforces IP rate limiting, strict Zod validation, and the atomic daily budget lifecycle (`reserve → settle/release`) via hardened `SECURITY DEFINER` RPCs before/after the Gemini call. Extracted workloads always pass through a human review step.

### Supabase schema & security boundaries
Migrations under `supabase/migrations/` define `reports`, `leads`, `llm_usage`, `llm_budget_reservations`, and `llm_daily_budget_state`. RLS: column-restricted anon `SELECT` on published, non-expired, non-deleted `reports` only; default-deny on all private tables. `SUPABASE_SERVICE_ROLE_KEY` is server-only (`src/lib/supabase/server.ts`, guarded by `server-only` and a `typeof window` check). `src/lib/supabase/env.ts` validates `NEXT_PUBLIC_SUPABASE_URL` as an HTTPS project-root URL (no path/query/fragment; `http://` allowed only for localhost/loopback dev hosts) and reports configuration errors without exposing values.

### Public reports
`ShareReportPanel` → `POST /api/reports/publish` recomputes the portfolio server-side, builds an allowlisted zero-PII snapshot (`src/lib/reports/publicSnapshot.ts`), generates an `mm_` slug, and calls the `publish_public_report` RPC (atomic `INSERT ... ON CONFLICT`, nested snapshot validation, 90-day expiry). `/r/[slug]` renders only the stored snapshot via the anon client; `getPublicReportForRoute` returns `null` only for genuinely missing/unpublished/expired reports and throws a generic error for outages.

### Lead capture
`LeadCapturePanel` (rendered on complete analyses and public report pages) posts to `POST /api/leads`: IP rate limit (`lead-submit`, 5/10min), 1 MiB body cap, strict Zod, optional `reportSlug` resolved server-side via RLS-bound anon client, persistence via `createPrivateLead` (idempotency-key replay + `23505` race handling), then Resend acknowledgement (`src/lib/email/resend.ts`, `Idempotency-Key` header) with `email_status` tracking. Email failure never loses the lead.

### Rate limiting
`src/lib/security/rateLimit.ts` provides fixed-window IP limiting: Upstash Redis when `UPSTASH_REDIS_REST_URL`/`_TOKEN` are set, otherwise a per-instance in-memory fallback (not coordinated across instances).

### Idempotency
Report publishing, lead capture, and Gemini budget reservations all use client-generated UUID idempotency keys enforced by unique indexes/RPCs.

---

## 5. Security and Privacy

- **Secret boundary:** `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY` are server-only; only `NEXT_PUBLIC_*` values reach the browser.
- **Public/private separation:** public snapshots are strict allowlists (no emails, companies, prompts, API keys, internal IDs); `leads` is unreachable by anon/authenticated roles.
- **Consent separation:** lead-capture consent and public-report publishing consent are independent explicit checks.
- **Environment hygiene:** `.env.example` holds placeholders only; `.env*` files are gitignored; `.env.local` is never committed.
- ** Abuse controls:** IP rate limits on all public POST endpoints; body size caps; strict schemas; no PII in logs or public snapshots.

---

## 6. Current Limitations

- Cloud Supabase migrations are authored in-repo; live application status was not re-verified in this session (anon read connectivity confirmed 2026-12-17).
- `tests/database-postgres.integration.test.ts` has not been run against production (destructive by design).
- Turnstile is documented but not wired into submission routes.
- Upstash is not configured locally; rate limiting uses the in-memory fallback.
- Resend is not configured locally; lead acknowledgement reports `emailStatus: "unavailable"`.
- Deployment (Vercel) and browser E2E testing are pending.
- GitHub Actions CI is configured but has not yet been confirmed by a remote run.
