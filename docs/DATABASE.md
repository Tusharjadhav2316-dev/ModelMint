# ModelMint — Database Architecture & Security Guide

> **Scope:** Day 2, Task 1 — Supabase PostgreSQL schema, Row Level Security (RLS), atomic AI budget RPCs, and server-only Next.js integration.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    REPORTS ||--o{ LEADS : "optional reference (ON DELETE SET NULL)"
    LLM_DAILY_BUDGET_STATE ||--o{ LLM_BUDGET_RESERVATIONS : "serializes UTC daily cap"
    LLM_BUDGET_RESERVATIONS ||--|| LLM_USAGE : "1:1 via request_id"

    REPORTS {
        uuid id PK
        text slug UK
        jsonb public_snapshot
        boolean is_published
        timestamptz consent_accepted_at
        text catalog_version
        uuid idempotency_key UK
        timestamptz created_at
        timestamptz expires_at
        timestamptz deleted_at
    }

    LEADS {
        uuid id PK
        uuid report_id FK
        uuid idempotency_key UK
        text email
        text company
        text role
        text monthly_spend_band
        text intent
        boolean consent
        text email_status
        timestamptz created_at
    }

    LLM_DAILY_BUDGET_STATE {
        date budget_date PK
        numeric daily_cap_usd
        timestamptz cap_exceeded_at
        timestamptz updated_at
    }

    LLM_BUDGET_RESERVATIONS {
        uuid id PK
        text request_id UK
        date reservation_date
        numeric reserved_amount_usd
        numeric actual_amount_usd
        text status
        timestamptz expires_at
        timestamptz created_at
        timestamptz settled_at
    }

    LLM_USAGE {
        uuid id PK
        text provider
        text model
        text request_id UK
        date usage_date
        integer input_tokens
        integer output_tokens
        numeric estimated_cost_usd
        numeric actual_cost_usd
        text status
        timestamptz created_at
        timestamptz settled_at
    }
```

---

## 2. Table Descriptions & Relationships

1. **`public.reports`**: Stores intentionally published, zero-PII optimization report snapshots keyed by a non-guessable URL-safe `slug` (`12–32` chars). Uses `is_published`, `consent_accepted_at`, `expires_at` (90-day default), and `deleted_at` soft-deletion.
2. **`public.leads`**: Stores private user contact and email-delivery state (`email`, optional `company`, `role`, `monthly_spend_band`, `intent`, `consent = true`). References `reports.id` with `ON DELETE SET NULL` so report expiration or cleanup never destroys lead audit records.
3. **`public.llm_usage`**: Audits Gemini API calls (`provider`, `model`, `request_id`, `input_tokens`, `output_tokens`, `estimated_cost_usd`, true unclipped `actual_cost_usd`, `status`). Stores zero raw prompts and zero API keys.
4. **`public.llm_budget_reservations`**: Tracks the concurrency-safe pre-call reservation lifecycle (`reserved` $\to$ `settled` | `released` | `expired`) per `request_id`.
5. **`public.llm_daily_budget_state`**: One row per UTC `budget_date` serving as the trusted server-side cap (`$3.50/day`, enforced `<= 3.500000`) and serialized `FOR UPDATE` row-lock anchor—solving the `READ COMMITTED` empty-table lock gap at `00:00 UTC`.

---

## 3. RLS Security Model & Public/Private Separation

- **RLS Enabled Everywhere**: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` is applied to all five tables (`202612140002_rls_policies.sql`).
- **`public.reports`**:
  - `anon` and `authenticated` hold column-restricted `SELECT (id, slug, public_snapshot, created_at, expires_at)` only—hiding `idempotency_key`, `consent_accepted_at`, and `deleted_at`.
  - **PostgREST / Supabase Client Requirement**: Because column-level grants intentionally disallow `SELECT *`, any `anon` or `authenticated` query against `public.reports` (including PostgREST `/rest/v1/reports`) **must explicitly specify** `?select=id,slug,public_snapshot,created_at,expires_at` (as enforced in `src/lib/db/reports.ts`).
  - Policy `reports_public_read` permits `SELECT` strictly when `is_published = true AND deleted_at IS NULL AND expires_at > pg_catalog.now()`.
  - All `INSERT`, `UPDATE`, and `DELETE` privileges are revoked from `PUBLIC`, `anon`, and `authenticated`.
  - Publishing happens exclusively through `public.publish_public_report(...)`, which validates `consent_accepted_at`, uses atomic `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING` (rejecting payload mismatches on reused idempotency keys), captures a single transaction timestamp for `created_at`/`expires_at`, and runs `public.validate_public_snapshot(...)` (strict nested JSONB allowlist covering top-level, `summary`, `assumptions`, `workloads[]`, and `topOptions[]`).
- **`public.leads`, `public.llm_usage`, `public.llm_budget_reservations`, `public.llm_daily_budget_state`**:
  - All privileges revoked from `PUBLIC`, `anon`, and `authenticated`; zero permissive policies exist (default-deny).
- **Hardened `SECURITY DEFINER` RPCs (`202612140003_budget_functions.sql`)**:
  - Every function declares `SECURITY DEFINER SET search_path = ''` and qualifies all objects (`public.*`, `pg_catalog.*`).
  - `EXECUTE` is revoked from `PUBLIC`, `anon`, and `authenticated` and granted **only** to `service_role`.
  - Next.js server wrappers (`src/lib/supabase/server.ts`) enforce `import "server-only"` and `typeof window !== "undefined"` guards.

---

## 4. Budget Reservation Lifecycle & Atomic Accounting

```text
  [reserve_ai_budget] ──(approved)──> [reserved] ──(Gemini OK)──> [settle_ai_budget]
                                          │                            │
                              (timeout/fail/TTL)          ┌────────────┴────────────┐
                                  │                       ▼                         ▼
                                  ▼                 (<= $3.50)                 (> $3.50 Overrun)
                         [released / expired]       [settled]       [settled + cap_exceeded_at set]
                                                                    [llm_usage = failed_cap_exceeded]
                                                                    [returns SETTLEMENT_CAP_EXCEEDED]
```

### Admission-Control Semantics & Overrun Handling
- **`$3.50 / UTC day` is an admission-control cap**, safely below the assignment's `$5.00/day` maximum. Because a provider request that has already been dispatched cannot be un-billed retroactively, `$3.50` is not a mathematical guarantee against post-request provider billing overruns. Therefore, callers must reserve a **conservative worst-case ceiling estimate** before calling Gemini.
- **No Clamping**: If `settle_ai_budget` receives an actual cost that pushes the UTC day past `$3.50`, it **never clips** `actual_amount_usd` or `actual_cost_usd`. It records the true cost, marks `llm_usage.status = 'failed_cap_exceeded'`, sets `llm_daily_budget_state.cap_exceeded_at`, returns `SETTLEMENT_CAP_EXCEEDED`, and blocks all subsequent reservations for that UTC day.
- **Deadlock-Free Lock Ordering**: `reserve_ai_budget`, `settle_ai_budget`, `release_ai_budget`, and `expire_ai_reservations` **all** lock `llm_daily_budget_state(target_date)` first (`FOR UPDATE`) before locking `llm_budget_reservations` or `llm_usage`.
- **Midnight UTC Boundaries**: Every reservation records its originating `reservation_date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date`. Settlement and release always target the reservation's stored `reservation_date`, so in-flight requests spanning `23:59:58` $\to$ `00:00:02 UTC` settle consistently against their starting UTC day.

---

## 5. Setup & Migration Application

### Local PostgreSQL Testing Setup
1. Point `TEST_DATABASE_URL` to a local PostgreSQL 15+ instance (e.g., via Docker or Supabase CLI `supabase start`).
2. Run unit & integration tests:
   ```bash
   npm run test:run
   ```
   *(Without `TEST_DATABASE_URL`, `tests/database-postgres.integration.test.ts` remains explicitly skipped/pending.)*

### Cloud Supabase Setup & Migration Instructions
1. Create a Supabase project and copy `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` into `.env.local` (never commit `.env.local`).
2. Apply migrations in order via Supabase SQL Editor or Supabase CLI (`supabase db push`):
   - `supabase/migrations/202612140001_initial_schema.sql`
   - `supabase/migrations/202612140002_rls_policies.sql`
   - `supabase/migrations/202612140003_budget_functions.sql`
3. Confirm in **Database $\to$ Tables** that RLS is enabled on all five tables and only `reports` has an `anon`/`authenticated` `SELECT` policy.

---

## 6. Known Limitations

- **Cloud Migrations Not Yet Applied**: Migrations have not yet been executed against your cloud Supabase instance (awaiting explicit confirmation).
- **Live PostgreSQL Integration Tests Pending**: Live DB concurrency and `anon`/`authenticated` RLS verification require `TEST_DATABASE_URL` pointing to an accessible PostgreSQL/Supabase instance.
- **Physical Purging of Expired Reports**: Expired reports are immediately hidden by RLS at `expires_at`, while physical row deletion after 90 days requires a future scheduled cleanup job (`pg_cron` or maintenance task).
