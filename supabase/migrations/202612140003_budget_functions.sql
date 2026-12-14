-- ============================================================================
-- ModelMint — Migration 0003: Hardened Atomic Budget & Publishing Functions
-- Security properties:
--   - All functions are SECURITY DEFINER with SET search_path = ''.
--   - Every table and pg_catalog helper is explicitly schema-qualified.
--   - EXECUTE is revoked from PUBLIC, anon, and authenticated, and granted
--     exclusively to service_role.
-- Lock hierarchy (deadlock-free):
--   Always acquire row lock on public.llm_daily_budget_state(target_date)
--   BEFORE locking or mutating public.llm_budget_reservations / public.llm_usage.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Expire Stale AI Budget Reservations (Daily-State-Row-First Lock)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_ai_reservations(
  p_date date DEFAULT ((pg_catalog.timezone('UTC', pg_catalog.now()))::date)
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_target_date date := COALESCE(
    p_date,
    (pg_catalog.timezone('UTC', pg_catalog.now()))::date
  );
  v_expired_count integer := 0;
BEGIN
  -- Lock daily state anchor first to serialize with reserve/settle/release
  INSERT INTO public.llm_daily_budget_state (budget_date)
  VALUES (v_target_date)
  ON CONFLICT (budget_date) DO NOTHING;

  PERFORM 1
  FROM public.llm_daily_budget_state AS d
  WHERE d.budget_date = v_target_date
  FOR UPDATE;

  WITH expired_rows AS (
    UPDATE public.llm_budget_reservations AS r
    SET status = 'expired'
    WHERE r.reservation_date = v_target_date
      AND r.status = 'reserved'
      AND r.expires_at <= pg_catalog.now()
    RETURNING r.request_id
  ),
  updated_usage AS (
    UPDATE public.llm_usage AS u
    SET status = 'expired'
    FROM expired_rows AS e
    WHERE u.request_id = e.request_id
      AND u.status = 'reserved'
  )
  SELECT pg_catalog.count(*)::integer
  INTO v_expired_count
  FROM expired_rows;

  RETURN COALESCE(v_expired_count, 0);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Atomically Reserve AI Budget ($3.50/UTC-day Admission-Control Cap)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reserve_ai_budget(
  p_request_id text,
  p_reserved_amount_usd numeric,
  p_ttl_seconds integer DEFAULT 60,
  p_provider text DEFAULT 'google',
  p_model text DEFAULT 'gemini-2.5-flash'
)
RETURNS TABLE (
  approved boolean,
  code text,
  reservation_id uuid,
  reservation_date date,
  reserved_amount_usd numeric,
  remaining_daily_budget_usd numeric,
  daily_cap_usd numeric,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_today date := (pg_catalog.timezone('UTC', pg_catalog.now()))::date;
  v_existing_date date;
  v_daily_cap numeric(12,6);
  v_cap_exceeded_at timestamptz;
  v_active_total numeric(12,6) := 0;
  v_existing public.llm_budget_reservations%ROWTYPE;
  v_new_id uuid;
  v_expires_at timestamptz;
BEGIN
  -- Strict input validation (cap is never accepted from caller)
  IF p_request_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_request_id)) = 0 THEN
    RETURN QUERY SELECT false, 'INVALID_REQUEST_ID'::text, NULL::uuid, v_today, 0::numeric, 0::numeric, 3.500000::numeric, NULL::timestamptz;
    RETURN;
  END IF;

  IF p_reserved_amount_usd IS NULL OR p_reserved_amount_usd <= 0 THEN
    RETURN QUERY SELECT false, 'INVALID_RESERVATION_AMOUNT'::text, NULL::uuid, v_today, 0::numeric, 0::numeric, 3.500000::numeric, NULL::timestamptz;
    RETURN;
  END IF;

  IF p_ttl_seconds IS NULL OR p_ttl_seconds < 10 OR p_ttl_seconds > 300 THEN
    RETURN QUERY SELECT false, 'INVALID_TTL'::text, NULL::uuid, v_today, 0::numeric, 0::numeric, 3.500000::numeric, NULL::timestamptz;
    RETURN;
  END IF;

  IF p_provider IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_provider)) = 0
     OR p_model IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_model)) = 0 THEN
    RETURN QUERY SELECT false, 'INVALID_PROVIDER_OR_MODEL'::text, NULL::uuid, v_today, 0::numeric, 0::numeric, 3.500000::numeric, NULL::timestamptz;
    RETURN;
  END IF;

  -- Check whether request_id already exists before acquiring any daily lock so
  -- cross-UTC-midnight retries lock the originating reservation_date first.
  SELECT r.reservation_date
  INTO v_existing_date
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id;

  IF FOUND THEN
    INSERT INTO public.llm_daily_budget_state (budget_date)
    VALUES (v_existing_date)
    ON CONFLICT (budget_date) DO NOTHING;

    SELECT d.daily_cap_usd
    INTO v_daily_cap
    FROM public.llm_daily_budget_state AS d
    WHERE d.budget_date = v_existing_date
    FOR UPDATE;

    PERFORM public.expire_ai_reservations(v_existing_date);

    SELECT *
    INTO v_existing
    FROM public.llm_budget_reservations AS r
    WHERE r.request_id = p_request_id
    FOR UPDATE;

    SELECT COALESCE(SUM(
      CASE
        WHEN r.status = 'reserved' THEN r.reserved_amount_usd
        WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
        ELSE 0
      END
    ), 0)
    INTO v_active_total
    FROM public.llm_budget_reservations AS r
    WHERE r.reservation_date = v_existing_date;

    RETURN QUERY SELECT
      false,
      'DUPLICATE_REQUEST_ID'::text,
      v_existing.id,
      v_existing.reservation_date,
      v_existing.reserved_amount_usd,
      GREATEST(0::numeric, v_daily_cap - v_active_total),
      v_daily_cap,
      v_existing.expires_at;
    RETURN;
  END IF;

  -- Lock today's daily state anchor first (prevents empty-table concurrency gap)
  INSERT INTO public.llm_daily_budget_state (budget_date)
  VALUES (v_today)
  ON CONFLICT (budget_date) DO NOTHING;

  SELECT d.daily_cap_usd, d.cap_exceeded_at
  INTO v_daily_cap, v_cap_exceeded_at
  FROM public.llm_daily_budget_state AS d
  WHERE d.budget_date = v_today
  FOR UPDATE;

  -- Explicitly transition expired reservations before accounting
  PERFORM public.expire_ai_reservations(v_today);

  -- Re-check duplicate request_id under today's lock for same-day concurrent retries
  SELECT *
  INTO v_existing
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id
  FOR UPDATE;

  IF FOUND THEN
    SELECT COALESCE(SUM(
      CASE
        WHEN r.status = 'reserved' THEN r.reserved_amount_usd
        WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
        ELSE 0
      END
    ), 0)
    INTO v_active_total
    FROM public.llm_budget_reservations AS r
    WHERE r.reservation_date = v_existing.reservation_date;

    RETURN QUERY SELECT
      false,
      'DUPLICATE_REQUEST_ID'::text,
      v_existing.id,
      v_existing.reservation_date,
      v_existing.reserved_amount_usd,
      GREATEST(0::numeric, v_daily_cap - v_active_total),
      v_daily_cap,
      v_existing.expires_at;
    RETURN;
  END IF;

  -- Compute active reserved + settled liability for today
  SELECT COALESCE(SUM(
    CASE
      WHEN r.status = 'reserved' THEN r.reserved_amount_usd
      WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
      ELSE 0
    END
  ), 0)
  INTO v_active_total
  FROM public.llm_budget_reservations AS r
  WHERE r.reservation_date = v_today;

  -- Enforce admission-control cap (and explicit post-overrun day lock)
  IF v_cap_exceeded_at IS NOT NULL OR (v_active_total + p_reserved_amount_usd) > v_daily_cap THEN
    RETURN QUERY SELECT
      false,
      'DAILY_CAP_EXCEEDED'::text,
      NULL::uuid,
      v_today,
      0::numeric,
      GREATEST(0::numeric, v_daily_cap - v_active_total),
      v_daily_cap,
      NULL::timestamptz;
    RETURN;
  END IF;

  v_expires_at := pg_catalog.now() + pg_catalog.make_interval(secs => p_ttl_seconds);

  INSERT INTO public.llm_budget_reservations (
    request_id,
    reservation_date,
    reserved_amount_usd,
    status,
    expires_at
  )
  VALUES (
    p_request_id,
    v_today,
    p_reserved_amount_usd,
    'reserved',
    v_expires_at
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.llm_usage (
    provider,
    model,
    request_id,
    usage_date,
    input_tokens,
    output_tokens,
    estimated_cost_usd,
    status
  )
  VALUES (
    pg_catalog.btrim(p_provider),
    pg_catalog.btrim(p_model),
    p_request_id,
    v_today,
    0,
    0,
    p_reserved_amount_usd,
    'reserved'
  );

  RETURN QUERY SELECT
    true,
    'RESERVED'::text,
    v_new_id,
    v_today,
    p_reserved_amount_usd,
    GREATEST(0::numeric, v_daily_cap - (v_active_total + p_reserved_amount_usd)),
    v_daily_cap,
    v_expires_at;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Atomically Settle AI Budget (Preserves True Cost & Blocks Day on Overrun)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.settle_ai_budget(
  p_request_id text,
  p_actual_amount_usd numeric,
  p_input_tokens integer,
  p_output_tokens integer
)
RETURNS TABLE (
  settled boolean,
  code text,
  actual_amount_usd numeric,
  daily_total_usd numeric,
  remaining_daily_budget_usd numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res_date date;
  v_daily_cap numeric(12,6);
  v_res public.llm_budget_reservations%ROWTYPE;
  v_other_total numeric(12,6) := 0;
  v_new_total numeric(12,6) := 0;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF p_request_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_request_id)) = 0 THEN
    RETURN QUERY SELECT false, 'INVALID_REQUEST_ID'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  IF p_actual_amount_usd IS NULL OR p_actual_amount_usd < 0 THEN
    RETURN QUERY SELECT false, 'INVALID_ACTUAL_AMOUNT'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  IF p_input_tokens IS NULL OR p_input_tokens < 0 OR p_output_tokens IS NULL OR p_output_tokens < 0 THEN
    RETURN QUERY SELECT false, 'INVALID_TOKEN_COUNT'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  -- Lookup originating reservation UTC date first, then lock daily state before reservation row
  SELECT r.reservation_date
  INTO v_res_date
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND'::text, 0::numeric, 0::numeric, 0::numeric;
    RETURN;
  END IF;

  INSERT INTO public.llm_daily_budget_state (budget_date)
  VALUES (v_res_date)
  ON CONFLICT (budget_date) DO NOTHING;

  SELECT d.daily_cap_usd
  INTO v_daily_cap
  FROM public.llm_daily_budget_state AS d
  WHERE d.budget_date = v_res_date
  FOR UPDATE;

  -- Lock the reservation row
  SELECT *
  INTO v_res
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id
  FOR UPDATE;

  IF v_res.status = 'settled' THEN
    SELECT COALESCE(SUM(
      CASE
        WHEN r.status = 'reserved' THEN r.reserved_amount_usd
        WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
        ELSE 0
      END
    ), 0)
    INTO v_new_total
    FROM public.llm_budget_reservations AS r
    WHERE r.reservation_date = v_res_date;

    RETURN QUERY SELECT
      false,
      'ALREADY_SETTLED'::text,
      COALESCE(v_res.actual_amount_usd, 0::numeric),
      v_new_total,
      GREATEST(0::numeric, v_daily_cap - v_new_total);
    RETURN;
  END IF;

  IF v_res.status = 'released' THEN
    SELECT COALESCE(SUM(
      CASE
        WHEN r.status = 'reserved' THEN r.reserved_amount_usd
        WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
        ELSE 0
      END
    ), 0)
    INTO v_new_total
    FROM public.llm_budget_reservations AS r
    WHERE r.reservation_date = v_res_date;

    RETURN QUERY SELECT
      false,
      'ALREADY_RELEASED'::text,
      0::numeric,
      v_new_total,
      GREATEST(0::numeric, v_daily_cap - v_new_total);
    RETURN;
  END IF;

  IF v_res.status = 'expired' OR v_res.expires_at <= v_now THEN
    IF v_res.status = 'reserved' THEN
      UPDATE public.llm_budget_reservations AS r
      SET status = 'expired'
      WHERE r.id = v_res.id;

      UPDATE public.llm_usage AS u
      SET status = 'expired'
      WHERE u.request_id = p_request_id
        AND u.status = 'reserved';
    END IF;

    SELECT COALESCE(SUM(
      CASE
        WHEN r.status = 'reserved' THEN r.reserved_amount_usd
        WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
        ELSE 0
      END
    ), 0)
    INTO v_new_total
    FROM public.llm_budget_reservations AS r
    WHERE r.reservation_date = v_res_date;

    RETURN QUERY SELECT
      false,
      'RESERVATION_EXPIRED'::text,
      0::numeric,
      v_new_total,
      GREATEST(0::numeric, v_daily_cap - v_new_total);
    RETURN;
  END IF;

  -- Compute active liability excluding this request
  SELECT COALESCE(SUM(
    CASE
      WHEN r.status = 'reserved' THEN r.reserved_amount_usd
      WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
      ELSE 0
    END
  ), 0)
  INTO v_other_total
  FROM public.llm_budget_reservations AS r
  WHERE r.reservation_date = v_res_date
    AND r.id <> v_res.id;

  v_new_total := v_other_total + p_actual_amount_usd;

  -- Never clamp actual_amount_usd or actual_cost_usd; preserve true cost
  UPDATE public.llm_budget_reservations AS r
  SET
    status = 'settled',
    actual_amount_usd = p_actual_amount_usd,
    settled_at = v_now
  WHERE r.id = v_res.id;

  IF v_new_total > v_daily_cap THEN
    UPDATE public.llm_usage AS u
    SET
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      actual_cost_usd = p_actual_amount_usd,
      status = 'failed_cap_exceeded',
      settled_at = v_now
    WHERE u.request_id = p_request_id;

    UPDATE public.llm_daily_budget_state AS d
    SET
      cap_exceeded_at = COALESCE(d.cap_exceeded_at, v_now),
      updated_at = v_now
    WHERE d.budget_date = v_res_date;

    RETURN QUERY SELECT
      false,
      'SETTLEMENT_CAP_EXCEEDED'::text,
      p_actual_amount_usd,
      v_new_total,
      0::numeric;
    RETURN;
  END IF;

  UPDATE public.llm_usage AS u
  SET
    input_tokens = p_input_tokens,
    output_tokens = p_output_tokens,
    actual_cost_usd = p_actual_amount_usd,
    status = 'settled',
    settled_at = v_now
  WHERE u.request_id = p_request_id;

  UPDATE public.llm_daily_budget_state AS d
  SET updated_at = v_now
  WHERE d.budget_date = v_res_date;

  RETURN QUERY SELECT
    true,
    'SETTLED'::text,
    p_actual_amount_usd,
    v_new_total,
    GREATEST(0::numeric, v_daily_cap - v_new_total);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Release Active AI Budget Reservation on Failure / Timeout
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_ai_budget(
  p_request_id text
)
RETURNS TABLE (
  released boolean,
  code text,
  remaining_daily_budget_usd numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res_date date;
  v_daily_cap numeric(12,6) := 3.500000;
  v_res public.llm_budget_reservations%ROWTYPE;
  v_active_total numeric(12,6) := 0;
BEGIN
  IF p_request_id IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_request_id)) = 0 THEN
    RETURN QUERY SELECT false, 'INVALID_REQUEST_ID'::text, 0::numeric;
    RETURN;
  END IF;

  SELECT r.reservation_date
  INTO v_res_date
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'NOT_FOUND'::text, 0::numeric;
    RETURN;
  END IF;

  INSERT INTO public.llm_daily_budget_state (budget_date)
  VALUES (v_res_date)
  ON CONFLICT (budget_date) DO NOTHING;

  SELECT d.daily_cap_usd
  INTO v_daily_cap
  FROM public.llm_daily_budget_state AS d
  WHERE d.budget_date = v_res_date
  FOR UPDATE;

  SELECT *
  INTO v_res
  FROM public.llm_budget_reservations AS r
  WHERE r.request_id = p_request_id
  FOR UPDATE;

  IF v_res.status = 'reserved' THEN
    UPDATE public.llm_budget_reservations AS r
    SET status = 'released'
    WHERE r.id = v_res.id;

    UPDATE public.llm_usage AS u
    SET status = 'released'
    WHERE u.request_id = p_request_id
      AND u.status = 'reserved';
  END IF;

  SELECT COALESCE(SUM(
    CASE
      WHEN r.status = 'reserved' THEN r.reserved_amount_usd
      WHEN r.status = 'settled' THEN COALESCE(r.actual_amount_usd, r.reserved_amount_usd)
      ELSE 0
    END
  ), 0)
  INTO v_active_total
  FROM public.llm_budget_reservations AS r
  WHERE r.reservation_date = v_res_date;

  IF v_res.status = 'reserved' THEN
    RETURN QUERY SELECT true, 'RELEASED'::text, GREATEST(0::numeric, v_daily_cap - v_active_total);
    RETURN;
  END IF;

  RETURN QUERY SELECT
    false,
    ('ALREADY_' || pg_catalog.upper(v_res.status))::text,
    GREATEST(0::numeric, v_daily_cap - v_active_total);
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Nested Public Report Snapshot Allowlist Validator
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_public_snapshot(
  p_snapshot jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_summary jsonb;
  v_assumptions jsonb;
  v_workloads jsonb;
  v_workload jsonb;
  v_options jsonb;
  v_option jsonb;
  v_key_count integer;
BEGIN
  IF p_snapshot IS NULL OR pg_catalog.jsonb_typeof(p_snapshot) <> 'object' THEN
    RAISE EXCEPTION 'public_snapshot must be a JSON object';
  END IF;

  -- Top-level strict allowlist (6 exact keys)
  SELECT pg_catalog.count(*)::integer
  INTO v_key_count
  FROM pg_catalog.jsonb_object_keys(p_snapshot);

  IF v_key_count <> 6 OR NOT (
    p_snapshot ?& ARRAY['schemaVersion', 'catalogVersion', 'generatedAt', 'summary', 'assumptions', 'workloads']
  ) THEN
    RAISE EXCEPTION 'public_snapshot top-level keys must strictly match allowlist';
  END IF;

  IF pg_catalog.jsonb_typeof(p_snapshot->'schemaVersion') <> 'string'
     OR (p_snapshot->>'schemaVersion') <> '1.0' THEN
    RAISE EXCEPTION 'public_snapshot.schemaVersion must be "1.0"';
  END IF;

  IF pg_catalog.jsonb_typeof(p_snapshot->'catalogVersion') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(p_snapshot->>'catalogVersion')) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'public_snapshot.catalogVersion must be a non-empty string (<= 60 chars)';
  END IF;

  IF pg_catalog.jsonb_typeof(p_snapshot->'generatedAt') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(p_snapshot->>'generatedAt')) NOT BETWEEN 1 AND 64 THEN
    RAISE EXCEPTION 'public_snapshot.generatedAt must be a non-empty string (<= 64 chars)';
  END IF;

  -- Nested summary strict allowlist (7 exact keys)
  v_summary := p_snapshot->'summary';
  IF pg_catalog.jsonb_typeof(v_summary) <> 'object' THEN
    RAISE EXCEPTION 'public_snapshot.summary must be an object';
  END IF;

  SELECT pg_catalog.count(*)::integer
  INTO v_key_count
  FROM pg_catalog.jsonb_object_keys(v_summary);

  IF v_key_count <> 7 OR NOT (
    v_summary ?& ARRAY[
      'currentMonthlyUsd',
      'verifiedOptimizedMonthlyUsd',
      'verifiedMonthlySavingsUsd',
      'verifiedSavingsPct',
      'illustrativeMeterlineMonthlyUsd',
      'illustrativeMeterlineSavingsUsd',
      'ctaTier'
    ]
  ) THEN
    RAISE EXCEPTION 'public_snapshot.summary keys must strictly match allowlist';
  END IF;

  IF pg_catalog.jsonb_typeof(v_summary->'currentMonthlyUsd') <> 'number'
     OR (v_summary->>'currentMonthlyUsd')::numeric < 0
     OR pg_catalog.jsonb_typeof(v_summary->'verifiedOptimizedMonthlyUsd') <> 'number'
     OR (v_summary->>'verifiedOptimizedMonthlyUsd')::numeric < 0
     OR pg_catalog.jsonb_typeof(v_summary->'verifiedMonthlySavingsUsd') <> 'number'
     OR pg_catalog.jsonb_typeof(v_summary->'verifiedSavingsPct') <> 'number'
     OR pg_catalog.jsonb_typeof(v_summary->'illustrativeMeterlineMonthlyUsd') <> 'number'
     OR (v_summary->>'illustrativeMeterlineMonthlyUsd')::numeric < 0
     OR pg_catalog.jsonb_typeof(v_summary->'illustrativeMeterlineSavingsUsd') <> 'number'
     OR pg_catalog.jsonb_typeof(v_summary->'ctaTier') <> 'string'
     OR (v_summary->>'ctaTier') NOT IN ('meterline_consult', 'standard', 'price_alert') THEN
    RAISE EXCEPTION 'public_snapshot.summary contains invalid field types, negative totals, or invalid ctaTier';
  END IF;

  -- Nested assumptions strict allowlist (4 exact keys, non-empty strings)
  v_assumptions := p_snapshot->'assumptions';
  IF pg_catalog.jsonb_typeof(v_assumptions) <> 'object' THEN
    RAISE EXCEPTION 'public_snapshot.assumptions must be an object';
  END IF;

  SELECT pg_catalog.count(*)::integer
  INTO v_key_count
  FROM pg_catalog.jsonb_object_keys(v_assumptions);

  IF v_key_count <> 4 OR NOT (
    v_assumptions ?& ARRAY[
      'routingSplitSource',
      'cachingHitRateAssumption',
      'batchTurnaroundNote',
      'meterlineDiscountDisclaimer'
    ]
  ) THEN
    RAISE EXCEPTION 'public_snapshot.assumptions keys must strictly match allowlist';
  END IF;

  IF pg_catalog.jsonb_typeof(v_assumptions->'routingSplitSource') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(v_assumptions->>'routingSplitSource')) NOT BETWEEN 1 AND 300
     OR pg_catalog.jsonb_typeof(v_assumptions->'cachingHitRateAssumption') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(v_assumptions->>'cachingHitRateAssumption')) NOT BETWEEN 1 AND 300
     OR pg_catalog.jsonb_typeof(v_assumptions->'batchTurnaroundNote') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(v_assumptions->>'batchTurnaroundNote')) NOT BETWEEN 1 AND 300
     OR pg_catalog.jsonb_typeof(v_assumptions->'meterlineDiscountDisclaimer') <> 'string'
     OR pg_catalog.char_length(pg_catalog.btrim(v_assumptions->>'meterlineDiscountDisclaimer')) NOT BETWEEN 1 AND 400 THEN
    RAISE EXCEPTION 'public_snapshot.assumptions values must be non-empty strings within length bounds';
  END IF;

  -- Nested workloads array & element strict allowlist (20 exact keys, 1..50 items)
  v_workloads := p_snapshot->'workloads';
  IF pg_catalog.jsonb_typeof(v_workloads) <> 'array'
     OR pg_catalog.jsonb_array_length(v_workloads) < 1
     OR pg_catalog.jsonb_array_length(v_workloads) > 50 THEN
    RAISE EXCEPTION 'public_snapshot.workloads must be an array of 1 to 50 items';
  END IF;

  FOR v_workload IN
    SELECT elem FROM pg_catalog.jsonb_array_elements(v_workloads) AS elem
  LOOP
    IF pg_catalog.jsonb_typeof(v_workload) <> 'object' THEN
      RAISE EXCEPTION 'Each workload entry must be an object';
    END IF;

    SELECT pg_catalog.count(*)::integer
    INTO v_key_count
    FROM pg_catalog.jsonb_object_keys(v_workload);

    IF v_key_count <> 20 OR NOT (
      v_workload ?& ARRAY[
        'label',
        'taskType',
        'qualityRequirement',
        'monthlyRequests',
        'avgInputTokens',
        'avgOutputTokens',
        'repeatedPrefixPct',
        'batchEligiblePct',
        'currentModelName',
        'currentProvider',
        'recommendedModelName',
        'recommendedProvider',
        'currentMonthlyUsd',
        'verifiedOptimizedMonthlyUsd',
        'verifiedSavingsUsd',
        'downgradeDeltaUsd',
        'routingDeltaUsd',
        'cachingDeltaUsd',
        'batchDeltaUsd',
        'topOptions'
      ]
    ) THEN
      RAISE EXCEPTION 'Workload item keys must strictly match allowlist';
    END IF;

    IF pg_catalog.jsonb_typeof(v_workload->'label') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'label')) NOT BETWEEN 1 AND 160
       OR pg_catalog.jsonb_typeof(v_workload->'taskType') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'taskType')) NOT BETWEEN 1 AND 80
       OR pg_catalog.jsonb_typeof(v_workload->'qualityRequirement') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'qualityRequirement')) NOT BETWEEN 1 AND 40
       OR pg_catalog.jsonb_typeof(v_workload->'currentModelName') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'currentModelName')) NOT BETWEEN 1 AND 120
       OR pg_catalog.jsonb_typeof(v_workload->'currentProvider') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'currentProvider')) NOT BETWEEN 1 AND 80
       OR pg_catalog.jsonb_typeof(v_workload->'recommendedModelName') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'recommendedModelName')) NOT BETWEEN 1 AND 120
       OR pg_catalog.jsonb_typeof(v_workload->'recommendedProvider') <> 'string'
       OR pg_catalog.char_length(pg_catalog.btrim(v_workload->>'recommendedProvider')) NOT BETWEEN 1 AND 80
       OR pg_catalog.jsonb_typeof(v_workload->'monthlyRequests') <> 'number'
       OR (v_workload->>'monthlyRequests')::numeric <= 0
       OR pg_catalog.jsonb_typeof(v_workload->'avgInputTokens') <> 'number'
       OR (v_workload->>'avgInputTokens')::numeric < 0
       OR pg_catalog.jsonb_typeof(v_workload->'avgOutputTokens') <> 'number'
       OR (v_workload->>'avgOutputTokens')::numeric < 0
       OR pg_catalog.jsonb_typeof(v_workload->'repeatedPrefixPct') <> 'number'
       OR (v_workload->>'repeatedPrefixPct')::numeric < 0
       OR (v_workload->>'repeatedPrefixPct')::numeric > 100
       OR pg_catalog.jsonb_typeof(v_workload->'batchEligiblePct') <> 'number'
       OR (v_workload->>'batchEligiblePct')::numeric < 0
       OR (v_workload->>'batchEligiblePct')::numeric > 100
       OR pg_catalog.jsonb_typeof(v_workload->'currentMonthlyUsd') <> 'number'
       OR (v_workload->>'currentMonthlyUsd')::numeric < 0
       OR pg_catalog.jsonb_typeof(v_workload->'verifiedOptimizedMonthlyUsd') <> 'number'
       OR (v_workload->>'verifiedOptimizedMonthlyUsd')::numeric < 0
       OR pg_catalog.jsonb_typeof(v_workload->'verifiedSavingsUsd') <> 'number'
       OR pg_catalog.jsonb_typeof(v_workload->'downgradeDeltaUsd') <> 'number'
       OR pg_catalog.jsonb_typeof(v_workload->'routingDeltaUsd') <> 'number'
       OR pg_catalog.jsonb_typeof(v_workload->'cachingDeltaUsd') <> 'number'
       OR pg_catalog.jsonb_typeof(v_workload->'batchDeltaUsd') <> 'number' THEN
      RAISE EXCEPTION 'Workload item contains invalid strings, types, or out-of-range numbers';
    END IF;

    -- Nested topOptions array & element strict allowlist (5 exact keys)
    v_options := v_workload->'topOptions';
    IF pg_catalog.jsonb_typeof(v_options) <> 'array'
       OR pg_catalog.jsonb_array_length(v_options) > 3 THEN
      RAISE EXCEPTION 'Workload.topOptions must be an array of at most 3 items';
    END IF;

    FOR v_option IN
      SELECT opt FROM pg_catalog.jsonb_array_elements(v_options) AS opt
    LOOP
      IF pg_catalog.jsonb_typeof(v_option) <> 'object' THEN
        RAISE EXCEPTION 'Each topOptions entry must be an object';
      END IF;

      SELECT pg_catalog.count(*)::integer
      INTO v_key_count
      FROM pg_catalog.jsonb_object_keys(v_option);

      IF v_key_count <> 5 OR NOT (
        v_option ?& ARRAY['modelName', 'provider', 'monthlyUsd', 'qualityBand', 'tradeoffNote']
      ) THEN
        RAISE EXCEPTION 'topOptions entry keys must strictly match allowlist';
      END IF;

      IF pg_catalog.jsonb_typeof(v_option->'modelName') <> 'string'
         OR pg_catalog.char_length(pg_catalog.btrim(v_option->>'modelName')) NOT BETWEEN 1 AND 120
         OR pg_catalog.jsonb_typeof(v_option->'provider') <> 'string'
         OR pg_catalog.char_length(pg_catalog.btrim(v_option->>'provider')) NOT BETWEEN 1 AND 80
         OR pg_catalog.jsonb_typeof(v_option->'monthlyUsd') <> 'number'
         OR (v_option->>'monthlyUsd')::numeric < 0
         OR pg_catalog.jsonb_typeof(v_option->'qualityBand') <> 'string'
         OR (v_option->>'qualityBand') NOT IN ('basic', 'standard', 'high', 'frontier')
         OR pg_catalog.jsonb_typeof(v_option->'tradeoffNote') <> 'string'
         OR pg_catalog.char_length(pg_catalog.btrim(v_option->>'tradeoffNote')) NOT BETWEEN 1 AND 400 THEN
        RAISE EXCEPTION 'topOptions entry contains invalid strings, negative cost, or invalid qualityBand';
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Controlled Server-Side Public Report Publishing RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.publish_public_report(
  p_slug text,
  p_public_snapshot jsonb,
  p_catalog_version text,
  p_consent_accepted_at timestamptz,
  p_idempotency_key uuid,
  p_expires_in_days integer DEFAULT 90
)
RETURNS TABLE (
  id uuid,
  slug text,
  is_published boolean,
  created_at timestamptz,
  expires_at timestamptz,
  replayed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.reports%ROWTYPE;
  v_created public.reports%ROWTYPE;
  v_now timestamptz := pg_catalog.now();
  v_expires_at timestamptz;
  v_trimmed_catalog text;
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^[A-Za-z0-9_-]{12,32}$' THEN
    RAISE EXCEPTION 'Invalid public report slug format';
  END IF;

  IF p_consent_accepted_at IS NULL THEN
    RAISE EXCEPTION 'Explicit consent timestamp is required before publishing a public report';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'idempotency_key is required';
  END IF;

  IF p_catalog_version IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_catalog_version)) = 0 THEN
    RAISE EXCEPTION 'catalog_version is required';
  END IF;

  IF p_expires_in_days IS NULL OR p_expires_in_days < 1 OR p_expires_in_days > 365 THEN
    RAISE EXCEPTION 'expires_in_days must be between 1 and 365';
  END IF;

  v_trimmed_catalog := pg_catalog.btrim(p_catalog_version);

  -- Enforce complete nested allowlist schema at the database boundary
  PERFORM public.validate_public_snapshot(p_public_snapshot);

  v_expires_at := v_now + pg_catalog.make_interval(days => p_expires_in_days);

  -- Atomic idempotent insert (prevents concurrent 23505 race on idempotency_key)
  INSERT INTO public.reports (
    slug,
    public_snapshot,
    is_published,
    consent_accepted_at,
    catalog_version,
    idempotency_key,
    created_at,
    expires_at
  )
  VALUES (
    p_slug,
    p_public_snapshot,
    true,
    p_consent_accepted_at,
    v_trimmed_catalog,
    p_idempotency_key,
    v_now,
    v_expires_at
  )
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING * INTO v_created;

  IF FOUND THEN
    RETURN QUERY SELECT
      v_created.id,
      v_created.slug,
      v_created.is_published,
      v_created.created_at,
      v_created.expires_at,
      false;
    RETURN;
  END IF;

  -- Idempotency key already exists: verify payload matches before replaying
  SELECT *
  INTO v_existing
  FROM public.reports AS r
  WHERE r.idempotency_key = p_idempotency_key;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Idempotency conflict could not be resolved for key %', p_idempotency_key;
  END IF;

  IF v_existing.slug IS DISTINCT FROM p_slug
     OR v_existing.catalog_version IS DISTINCT FROM v_trimmed_catalog
     OR v_existing.public_snapshot IS DISTINCT FROM p_public_snapshot THEN
    RAISE EXCEPTION 'Idempotency key % was already used with a different report payload', p_idempotency_key
      USING ERRCODE = '23505';
  END IF;

  RETURN QUERY SELECT
    v_existing.id,
    v_existing.slug,
    v_existing.is_published,
    v_existing.created_at,
    v_existing.expires_at,
    true;
END;
$$;

-- ----------------------------------------------------------------------------
-- Explicit Function Execute Permissions (service_role only)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.expire_ai_reservations(date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_ai_budget(text, numeric, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.settle_ai_budget(text, numeric, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_ai_budget(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_public_snapshot(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.publish_public_report(text, jsonb, text, timestamptz, uuid, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.expire_ai_reservations(date) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_ai_budget(text, numeric, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.settle_ai_budget(text, numeric, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_budget(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.validate_public_snapshot(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.publish_public_report(text, jsonb, text, timestamptz, uuid, integer) TO service_role;
