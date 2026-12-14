-- ============================================================================
-- ModelMint — Migration 0002: Row Level Security (RLS) & Least-Privilege Grants
-- Security boundary:
--   - public.reports: anon/authenticated may SELECT only safe non-PII columns
--     where is_published = true, deleted_at IS NULL, and expires_at > now().
--     Direct INSERT/UPDATE/DELETE from anon/authenticated is prohibited.
--   - public.leads, public.llm_usage, public.llm_budget_reservations,
--     public.llm_daily_budget_state: default-deny (all client privileges revoked).
-- ============================================================================

-- Enable Row Level Security on every application table
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llm_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llm_budget_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llm_daily_budget_state ENABLE ROW LEVEL SECURITY;

-- Revoke broad default privileges
-- Note: anon, authenticated, and service_role are Supabase-managed roles.
-- Non-Supabase local Postgres test suites must bootstrap those roles before applying this migration.
REVOKE ALL ON TABLE public.reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.leads FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.llm_usage FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.llm_budget_reservations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.llm_daily_budget_state FROM PUBLIC, anon, authenticated;

-- Grant full server-side access to service_role
GRANT ALL ON TABLE public.reports TO service_role;
GRANT ALL ON TABLE public.leads TO service_role;
GRANT ALL ON TABLE public.llm_usage TO service_role;
GRANT ALL ON TABLE public.llm_budget_reservations TO service_role;
GRANT ALL ON TABLE public.llm_daily_budget_state TO service_role;

-- Column-restricted public read on public.reports (hides idempotency_key, deleted_at, etc.)
GRANT SELECT (id, slug, public_snapshot, created_at, expires_at)
  ON public.reports
  TO anon, authenticated;

DROP POLICY IF EXISTS reports_public_read ON public.reports;
CREATE POLICY reports_public_read
  ON public.reports
  FOR SELECT
  TO anon, authenticated
  USING (
    is_published = true
    AND deleted_at IS NULL
    AND expires_at > pg_catalog.now()
  );
