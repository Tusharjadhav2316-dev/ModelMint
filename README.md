# ModelMint

ModelMint is a production-oriented LLM cost optimization application built with
Next.js 16 (App Router), React, TypeScript, Tailwind CSS, Supabase PostgreSQL,
Zod, Vitest, the Gemini API for workload intake, Upstash Redis rate limiting,
and Resend for transactional email.

## Features

- Six-provider model catalog with deterministic cost optimization engine.
- Persistent workload editor with localStorage draft persistence.
- Results dashboard with verified savings, Meterline hypothetical scenario,
  and shareable public reports (`/r/[slug]`).
- Gemini-powered plain-English workload intake with budget reservation and
  settlement.
- Lead capture on completed analyses and public report pages, persisted to
  Supabase and acknowledged by email via Resend.

## Getting Started

```bash
npm install
cp .env.example .env.local   # fill in values; never commit real secrets
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

See `.env.example`. Relevant groups:

- `NEXT_PUBLIC_APP_URL` — canonical app URL for share links and OG metadata.
  Required in production; localhost fallback is for development only.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` — Supabase access (service role is server-only).
- `GEMINI_API_KEY` — server-side workload intake.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — distributed rate
  limiting. Without them a per-instance in-memory limiter is used.
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — transactional lead acknowledgement
  emails. Without them leads are still saved; the API reports
  `emailStatus: "unavailable"`.
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` — reserved for bot
  protection (not currently wired into routes).

## Lead capture

After a completed analysis (or from a public `/r/[slug]` report), users can
submit work email, company, role, and monthly AI spend band through
`POST /api/leads`.

Flow:

1. `LeadCapturePanel` collects consent plus the four required fields and posts
   to `/api/leads` with a client-generated UUID idempotency key.
2. The route rate-limits by IP (`lead-submit` scope, 5 requests / 10 minutes),
   caps the body at 1 MiB, strictly validates with Zod, and optionally resolves
   a `reportSlug` to an internal report id via the anon client (RLS guarantees
   only published, non-expired reports resolve).
3. The lead is inserted into `public.leads` through the service-role client
   using the existing `idempotency_key` unique index for replay-safe dedup.
4. Only after a confirmed save does the route attempt a Resend acknowledgement
   email and record `email_status` (`sent`/`failed`). Email failure never loses
   the lead and never produces a false persistence error.

Response contract:

```json
{ "ok": true, "leadStatus": "saved", "emailStatus": "sent", "replayed": false }
```

`emailStatus` is `"sent"`, `"failed"`, or `"unavailable"`. Errors use
`{ ok: false, code, error, retryable }`.

### Operational limitations

- Rate limiting uses Upstash when configured; otherwise it is a per-instance
  in-memory fixed window and does not coordinate across instances.
- Deduplication is idempotency-key based only. There is no unique constraint
  on `(email, report_id)`, so the same person may submit again with a new
  idempotency key — this is intentional to avoid suppressing legitimate leads.
- Resend idempotency uses an `Idempotency-Key` header derived from the lead
  idempotency key when supported by the provider.
- Monthly spend bands are constrained by the deployed `leads` table CHECK
  constraint: `under_100`, `100_500`, `500_2000`, `2000_10000`, `over_10000`.
- Lead capture consent is separate from public-report publishing consent.

## Testing

```bash
npm run test:run
npm run typecheck
npm run lint
npm run build
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs `npm ci`, lint,
typecheck, `test:run`, and `build` on pushes and pull requests to `main`. The
build step uses CI-only placeholder Supabase values; no real secrets or live
services are required.

Do **not** run `tests/database-postgres.integration.test.ts` against the
production Supabase project — it performs destructive operations.
