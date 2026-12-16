# ModelMint — Build Log

> **Schedule Note:** Implementation began on the night of **2026-12-13** against the **2026-12-17 11:59 PM IST** deadline. All entries record actual working dates, hours, and verified output only.

## Day 1 — 2026-12-13

**Hours worked:** 0.5 hours (~23:29–23:59 IST)

**Shipped today:**
- Initialized the Next.js 16 (`16.5.1`) TypeScript, App Router, Tailwind CSS v4, and ESLint project as `modelmint` in the workspace.
- Configured Vitest (`vitest.config.mts`), `@testing-library/react`, `jsdom`, and `lucide-react`, plus `lint`, `typecheck`, `test`, `test:run`, and `build` npm scripts.
- Implemented the official Jet Black (`#050505`), Smoke Grey (`#252525`), and Cherry Red (`#D7193F`) CSS-variable design system in `src/app/globals.css`, paired with self-hosted `Plus Jakarta Sans` and `JetBrains Mono` variable fonts via `next/font/local`.
- Built reusable UI primitives (`BrandMark`, `Button`/`ButtonLink`, `Badge`) and layout shell (`Navbar`, `Footer`), plus `src/app/icon.svg`.
- Built the responsive `/` landing page with a CSS-only 3D smoky floating cost-analysis preview (`HeroVisual`), problem statement, three-step workflow, planned feature roadmap cards, and final CTA, plus the honest `/analyze` Day 1 placeholder route.
- Added `.env.example`, hardened `.gitignore` (`!.env.example`), wrote `tests/smoke.test.tsx`, and created `ARCHITECTURE.md`.
- Verified `npm run lint`, `npm run typecheck`, `npm run test:run` (3/3 passing), `npm run build`, and HTTP 200 responses on `/` and `/analyze`, then created the official local commit on `main`.

**Learned:**
- `create-next-app` rejects workspace directory names containing uppercase characters (`LocalPilot`), so scaffolding into a lowercase `modelmint` directory and moving files to the root cleanly sets the package name without altering the workspace folder.
- Self-hosting `Plus Jakarta Sans` and `JetBrains Mono` via `@fontsource-variable` + `next/font/local` makes production builds immune to `fonts.googleapis.com` proxy/offline failures while avoiding external font network requests.
- `vitest@5` requires `@types/node@^22` (matching Node `v22.15.0`) and an ESM config (`vitest.config.mts`) to avoid CommonJS loader warnings.

**Stuck on:**
- Initial `npx create-next-app` inside the sandbox hit a `403 Forbidden` network proxy block, and `next/font/google` could not reach `fonts.googleapis.com`; resolved by scaffolding outside the sandbox and switching to `next/font/local`.
- Git's default Windows `schannel` TLS backend raised `SEC_E_UNTRUSTED_ROOT` against `github.com`; resolved cleanly by configuring the repo-local `http.sslBackend=openssl` (with full TLS verification intact) and pushing `main` to `https://github.com/Tusharjadhav2316-dev/ModelMint`.

**Tomorrow:**
- Provision Supabase project, apply `001_init.sql` (including hardened atomic AI budget RPCs), and configure Upstash Redis + Resend sender verification.
- Research and cite official pricing, caching, and batch documentation for all 6 providers (including Together AI) across 18+ models in `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Implement Feature 1 (multi-workload intake form with `localStorage` persistence) and Feature 2 (Gemini plain-English extraction with review gate and manual fallback), plus Day 2 automated tests.

## Day 2 — 2026-12-14

**Hours worked:** In progress (Task 1 completed ~1.0 hour)

**Shipped today (Task 1 — Supabase & Database Foundation):**
- Created versioned PostgreSQL migrations under `supabase/migrations/` (`202612140001_initial_schema.sql`, `202612140002_rls_policies.sql`, `202612140003_budget_functions.sql`) defining `reports`, `leads`, `llm_usage`, `llm_budget_reservations`, and `llm_daily_budget_state`.
- Enabled least-privilege RLS across all five tables (column-restricted public `SELECT` on published non-expired/non-deleted `reports`; default-deny on `leads`, `llm_usage`, `llm_budget_reservations`, and `llm_daily_budget_state`).
- Implemented hardened `SECURITY DEFINER SET search_path = ''` RPCs (`expire_ai_reservations`, `reserve_ai_budget`, `settle_ai_budget`, `release_ai_budget`, `validate_public_snapshot`, `publish_public_report`) with `service_role`-only `EXECUTE`, daily-state-row-first lock ordering, true unclipped overrun accounting (`SETTLEMENT_CAP_EXCEEDED`), and nested DB-boundary allowlist validation.
- Installed `@supabase/supabase-js`, `zod`, `server-only`, and `pg` / `@types/pg`; added typed interfaces (`src/lib/types/database.ts`), Zod allowlist validation (`src/lib/db/validation.ts`), public/server Supabase clients (`src/lib/supabase/`), and typed DB/budget wrappers (`src/lib/db/`).
- Added unit/allowlist tests (`tests/database-foundation.test.ts`), gated real PostgreSQL integration tests (`tests/database-postgres.integration.test.ts`), and `docs/DATABASE.md`.
- Completed a dedicated SQL security & migration review and fixed 8 findings: removed Supabase-managed `CREATE ROLE` statements from cloud migrations (moved to test bootstrap), switched `publish_public_report` to atomic `INSERT ... ON CONFLICT DO NOTHING` with payload-mismatch rejection and aligned `created_at`/`expires_at` timestamps, tightened `validate_public_snapshot` string/USD bounds and `leads` email `CHECK` constraint, fixed cross-UTC-midnight duplicate lock ordering in `reserve_ai_budget`, returned accurate daily totals on `ALREADY_RELEASED`/`RESERVATION_EXPIRED`, and documented explicit PostgREST column selection.

**Learned:**
- Using a 1-row-per-UTC-date anchor (`llm_daily_budget_state`) prevents `READ COMMITTED` empty-table lock bypasses at UTC midnight, and keeping the same daily-state-row-first lock hierarchy in `expire_ai_reservations` eliminates races between expiry, release, and settlement.
- `server-only` rejects imports outside React Server environments in Vitest `jsdom`, requiring explicit test mocking alongside runtime `typeof window !== "undefined"` checks.

**Stuck on:**
- Cloud Supabase migrations have not been applied yet (waiting for explicit confirmation after pasting project keys into `.env.local`), and real PostgreSQL integration tests remain pending `TEST_DATABASE_URL`.

**Next (Day 2, Task 2+):**
- Apply migrations to Supabase once confirmed and verify live PostgreSQL RLS + concurrency tests.
- Complete verified pricing/quality catalog research (`PRICING_SOURCES.md`, `MODEL_TIERS.md`) and build Features 1 & 2.

## Day 2 (continued) — 2026-12-15

**Shipped today:**
- Verified multi-provider model catalog (`src/lib/catalog/`: providers, pricing, quality tiers, validation) covering six providers (`2f283da`).
- Persistent multi-workload editor with `localStorage` draft persistence, field validation, and row management (`25afe42`).
- Deterministic LLM cost optimization engine (`src/lib/engine/costEngine.ts`) with quality-floor filtering and non-overlapping marginal savings levers (`492a5b8`).
- Results dashboard with verified savings KPIs, optimization breakdown, heuristic assumption disclosures, and CTA tiers (`ad994f5`).
- Secure Gemini workload intake: `POST /api/workload/parse`, extraction prompt/config, IP rate limiting, and atomic daily budget reservation/settlement (`2bd92b5`).

## Day 3 — 2026-12-16

**Shipped today:**
- Budget settlement hardening: successful Gemini usage settlement is now enforced (`70c2e1c`).
- Secure shareable optimization reports: allowlisted zero-PII snapshot builder, `POST /api/reports/publish` with consent, idempotency, IP rate limiting, `/r/[slug]` public page, dynamic `opengraph-image`, and `ShareReportPanel` UI (`a95b352`).

## Day 4 — 2026-12-17

**Shipped today:**
- Lead capture workflow: `LeadCapturePanel` UI on completed analyses and public report pages, `POST /api/leads` (strict Zod, 1 MiB cap, `lead-submit` IP rate limit 5/10min, optional `reportSlug` → server-side report resolution), `createPrivateLead` idempotency with `23505` replay handling, `updateLeadEmailStatus`, and Resend acknowledgement email via `Idempotency-Key` (`735502b`).
- Supabase env hardening: `NEXT_PUBLIC_SUPABASE_URL` must be an HTTPS project-root URL (no path/query/fragment; `http://` only for localhost/loopback) with descriptive, value-free errors (`src/lib/supabase/env.ts` + `tests/supabase-env.test.ts`).
- GitHub Actions CI (`.github/workflows/ci.yml`): Node 22, `npm ci`, lint, typecheck, `test:run`, build on push/PR to `main`.
- Documentation reconciliation: `ARCHITECTURE.md` updated to current implementation; `README.md` rewritten with accurate feature/env/test docs.

**Verification evidence (this session):**
- Safe Vitest suite (excluding `tests/database-postgres.integration.test.ts`): 132 passed / 4 skipped across 15 files (skips are the gated Postgres integration suite — `TEST_DATABASE_URL` not configured).
- `npm run typecheck`, `npm run lint`, `npm run build`: passing.
- Anon-client read-only Supabase connectivity check: CONNECTION SUCCESS (2026-12-17).
- CI YAML validated locally with a YAML parser; actionlint not installed.
- Remote GitHub Actions confirmed: run on `4423062` completed **success** (run on `a1f2666` failed on a clean-checkout `LayoutProps` typecheck error, fixed by `4423062`).

**Pending / known limitations:**
- Cloud Supabase schema is reachable via the anon client (read-only `reports` SELECT succeeded), but full migration parity and live PostgreSQL integration tests remain unverified (`TEST_DATABASE_URL` not configured; suite is destructive by design and must only run against an isolated test database).
- Turnstile env vars documented but not wired into routes.
- Upstash not configured locally (in-memory rate-limit fallback in use).
- Resend not configured locally (`emailStatus: "unavailable"` path).
- Gemini intake verified end-to-end post-audit: one controlled `POST /api/workload/parse` request returned HTTP 200 (`gemini-2.5-flash`) with provenance-tagged drafts after an earlier upstream HTTP 503 degraded gracefully (502 + manual fallback). Budget reserve/settle RPCs executed against the configured Supabase project.
- Landing-page performance fix: `/analyze` links now use `prefetch={false}` so the heavy analyzer client bundle (incl. zod) is no longer downloaded on the landing page; obsolete "Day N" milestone copy replaced with live-feature labels.
- Vercel deployment pending; production-report publish and lead-submit happy paths not exercised against the production database (would create real records).
- Browser E2E partially complete; mobile Lighthouse performance remains below the 85 roadmap target under CPU-throttled emulation (see final audit report).
