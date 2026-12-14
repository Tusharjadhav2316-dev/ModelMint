import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ReleaseBudgetInputSchema,
  ReserveBudgetInputSchema,
  SettleBudgetInputSchema,
} from "@/lib/db/validation";
import type {
  BudgetReleaseResult,
  BudgetReservationResult,
  BudgetSettlementResult,
} from "@/lib/types/database";

interface RawReserveRow {
  approved: boolean;
  code: BudgetReservationResult["code"];
  reservation_id: string | null;
  reservation_date: string;
  reserved_amount_usd: number | string;
  remaining_daily_budget_usd: number | string;
  daily_cap_usd: number | string;
  expires_at: string | null;
}

interface RawSettleRow {
  settled: boolean;
  code: BudgetSettlementResult["code"];
  actual_amount_usd: number | string;
  daily_total_usd: number | string;
  remaining_daily_budget_usd: number | string;
}

interface RawReleaseRow {
  released: boolean;
  code: string;
  remaining_daily_budget_usd: number | string;
}

function firstRow<T>(data: unknown): T | null {
  if (Array.isArray(data)) {
    return (data[0] as T | undefined) ?? null;
  }
  return (data as T | null) ?? null;
}

export async function reserveAiBudget(
  input: unknown,
  client?: SupabaseClient
): Promise<BudgetReservationResult> {
  const parsed = ReserveBudgetInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const { data, error } = await supabase.rpc("reserve_ai_budget", {
    p_request_id: parsed.requestId,
    p_reserved_amount_usd: parsed.reservedAmountUsd,
    p_ttl_seconds: parsed.ttlSeconds,
    p_provider: parsed.provider,
    p_model: parsed.model,
  });

  if (error) {
    throw new Error(`Failed to reserve AI budget: ${error.message}`);
  }

  const row = firstRow<RawReserveRow>(data);
  if (!row) {
    throw new Error("reserve_ai_budget returned no result row");
  }

  return {
    approved: row.approved,
    code: row.code,
    reservationId: row.reservation_id,
    reservationDate: row.reservation_date,
    reservedAmountUsd: Number(row.reserved_amount_usd),
    remainingDailyBudgetUsd: Number(row.remaining_daily_budget_usd),
    dailyCapUsd: Number(row.daily_cap_usd),
    expiresAt: row.expires_at,
  };
}

export async function settleAiBudget(
  input: unknown,
  client?: SupabaseClient
): Promise<BudgetSettlementResult> {
  const parsed = SettleBudgetInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const { data, error } = await supabase.rpc("settle_ai_budget", {
    p_request_id: parsed.requestId,
    p_actual_amount_usd: parsed.actualAmountUsd,
    p_input_tokens: parsed.inputTokens,
    p_output_tokens: parsed.outputTokens,
  });

  if (error) {
    throw new Error(`Failed to settle AI budget: ${error.message}`);
  }

  const row = firstRow<RawSettleRow>(data);
  if (!row) {
    throw new Error("settle_ai_budget returned no result row");
  }

  return {
    settled: row.settled,
    code: row.code,
    actualAmountUsd: Number(row.actual_amount_usd),
    dailyTotalUsd: Number(row.daily_total_usd),
    remainingDailyBudgetUsd: Number(row.remaining_daily_budget_usd),
  };
}

export async function releaseAiBudget(
  input: unknown,
  client?: SupabaseClient
): Promise<BudgetReleaseResult> {
  const parsed = ReleaseBudgetInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const { data, error } = await supabase.rpc("release_ai_budget", {
    p_request_id: parsed.requestId,
  });

  if (error) {
    throw new Error(`Failed to release AI budget: ${error.message}`);
  }

  const row = firstRow<RawReleaseRow>(data);
  if (!row) {
    throw new Error("release_ai_budget returned no result row");
  }

  return {
    released: row.released,
    code: row.code,
    remainingDailyBudgetUsd: Number(row.remaining_daily_budget_usd),
  };
}

export async function expireAiReservations(
  targetDateUtc?: string,
  client?: SupabaseClient
): Promise<number> {
  const supabase = client ?? createServerSupabaseClient();

  const { data, error } = await supabase.rpc(
    "expire_ai_reservations",
    targetDateUtc ? { p_date: targetDateUtc } : {}
  );

  if (error) {
    throw new Error(`Failed to expire AI reservations: ${error.message}`);
  }

  return typeof data === "number" ? data : Number(data ?? 0);
}
