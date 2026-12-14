-- ============================================================================
-- ModelMint — Migration 0001: Initial Database Schema
-- Responsibilities:
--   1. public.reports                  (Publicly shareable, zero-PII snapshots)
--   2. public.leads                    (Private lead & email delivery records)
--   3. public.llm_usage                (Gemini API usage & cost audit ledger)
--   4. public.llm_budget_reservations  (Atomic pre-call budget reservation lifecycle)
--   5. public.llm_daily_budget_state   (UTC daily cap anchor & concurrency lock row)
-- ============================================================================

-- 1. Public Optimization Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  public_snapshot jsonb NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  consent_accepted_at timestamptz NOT NULL,
  catalog_version text NOT NULL,
  idempotency_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
  deleted_at timestamptz NULL,

  CONSTRAINT reports_slug_format_chk CHECK (slug ~ '^[A-Za-z0-9_-]{12,32}$'),
  CONSTRAINT reports_snapshot_object_chk CHECK (jsonb_typeof(public_snapshot) = 'object'),
  CONSTRAINT reports_catalog_version_chk CHECK (char_length(btrim(catalog_version)) > 0),
  CONSTRAINT reports_expiry_after_create_chk CHECK (expires_at > created_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_slug_unique
  ON public.reports (slug);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_idempotency_unique
  ON public.reports (idempotency_key);

CREATE INDEX IF NOT EXISTS idx_reports_public_active
  ON public.reports (expires_at)
  WHERE is_published = true AND deleted_at IS NULL;

COMMENT ON TABLE public.reports IS
  'Shareable LLM optimization report snapshots. Must never store PII (email, company, role, IP, or lead IDs).';
COMMENT ON COLUMN public.reports.slug IS
  'Non-guessable URL-safe public report identifier (12-32 chars).';
COMMENT ON COLUMN public.reports.public_snapshot IS
  'Allowlisted public report payload validated at both application and database publishing boundaries.';

-- 2. Private Lead Information
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NULL REFERENCES public.reports(id) ON DELETE SET NULL,
  idempotency_key uuid NOT NULL,
  email text NOT NULL,
  company text NULL,
  role text NULL,
  monthly_spend_band text NULL,
  intent text NOT NULL DEFAULT 'report_email',
  consent boolean NOT NULL,
  email_status text NOT NULL DEFAULT 'not_requested',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT leads_email_format_chk CHECK (
    char_length(email) BETWEEN 5 AND 320
    AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  CONSTRAINT leads_company_len_chk CHECK (company IS NULL OR char_length(company) <= 160),
  CONSTRAINT leads_role_len_chk CHECK (role IS NULL OR char_length(role) <= 120),
  CONSTRAINT leads_spend_band_chk CHECK (
    monthly_spend_band IS NULL OR
    monthly_spend_band IN ('under_100', '100_500', '500_2000', '2000_10000', 'over_10000')
  ),
  CONSTRAINT leads_intent_chk CHECK (
    intent IN ('report_email', 'meterline_consult', 'price_alert')
  ),
  CONSTRAINT leads_consent_required_chk CHECK (consent = true),
  CONSTRAINT leads_email_status_chk CHECK (
    email_status IN ('not_requested', 'sent', 'failed')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_idempotency_unique
  ON public.leads (idempotency_key);

CREATE INDEX IF NOT EXISTS idx_leads_report_id
  ON public.leads (report_id);

CREATE INDEX IF NOT EXISTS idx_leads_created_at
  ON public.leads (created_at DESC);

COMMENT ON TABLE public.leads IS
  'Private user lead and email-delivery state. Strictly isolated from anonymous/public report queries.';

-- 3. Gemini API Usage Audit Ledger
CREATE TABLE IF NOT EXISTS public.llm_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  model text NOT NULL,
  request_id text NOT NULL,
  usage_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(12,6) NOT NULL,
  actual_cost_usd numeric(12,6) NULL,
  status text NOT NULL DEFAULT 'reserved',
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz NULL,

  CONSTRAINT llm_usage_provider_chk CHECK (char_length(btrim(provider)) > 0),
  CONSTRAINT llm_usage_model_chk CHECK (char_length(btrim(model)) > 0),
  CONSTRAINT llm_usage_request_id_chk CHECK (char_length(btrim(request_id)) > 0),
  CONSTRAINT llm_usage_input_tokens_chk CHECK (input_tokens >= 0),
  CONSTRAINT llm_usage_output_tokens_chk CHECK (output_tokens >= 0),
  CONSTRAINT llm_usage_est_cost_chk CHECK (estimated_cost_usd >= 0),
  CONSTRAINT llm_usage_actual_cost_chk CHECK (actual_cost_usd IS NULL OR actual_cost_usd >= 0),
  CONSTRAINT llm_usage_status_chk CHECK (
    status IN ('reserved', 'settled', 'released', 'expired', 'failed_cap_exceeded')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_llm_usage_request_id_unique
  ON public.llm_usage (request_id);

CREATE INDEX IF NOT EXISTS idx_llm_usage_date_status
  ON public.llm_usage (usage_date, status);

COMMENT ON TABLE public.llm_usage IS
  'Audit ledger of AI extraction requests, token counts, and true unclipped costs. Stores no prompts or API keys.';

-- 4. Atomic AI Budget Reservations
CREATE TABLE IF NOT EXISTS public.llm_budget_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  reservation_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  reserved_amount_usd numeric(12,6) NOT NULL,
  actual_amount_usd numeric(12,6) NULL,
  status text NOT NULL DEFAULT 'reserved',
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz NULL,

  CONSTRAINT llm_reservations_request_id_chk CHECK (char_length(btrim(request_id)) > 0),
  CONSTRAINT llm_reservations_reserved_amt_chk CHECK (reserved_amount_usd > 0),
  CONSTRAINT llm_reservations_actual_amt_chk CHECK (
    actual_amount_usd IS NULL OR actual_amount_usd >= 0
  ),
  CONSTRAINT llm_reservations_status_chk CHECK (
    status IN ('reserved', 'settled', 'released', 'expired')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_llm_reservations_request_id_unique
  ON public.llm_budget_reservations (request_id);

CREATE INDEX IF NOT EXISTS idx_llm_reservations_date_status
  ON public.llm_budget_reservations (reservation_date, status);

CREATE INDEX IF NOT EXISTS idx_llm_reservations_active_expiry
  ON public.llm_budget_reservations (expires_at)
  WHERE status = 'reserved';

COMMENT ON TABLE public.llm_budget_reservations IS
  'Concurrency-safe pre-call reservation lifecycle enforcing the $3.50/UTC-day internal admission-control cap.';

-- 5. Server-Controlled Daily Budget State & Lock Anchor
CREATE TABLE IF NOT EXISTS public.llm_daily_budget_state (
  budget_date date PRIMARY KEY,
  daily_cap_usd numeric(12,6) NOT NULL DEFAULT 3.500000,
  cap_exceeded_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT llm_daily_cap_bound_chk CHECK (
    daily_cap_usd > 0 AND daily_cap_usd <= 3.500000
  )
);

COMMENT ON TABLE public.llm_daily_budget_state IS
  'One row per UTC day acting as the serialized lock anchor and trusted server-side cap ($3.50/day).';
