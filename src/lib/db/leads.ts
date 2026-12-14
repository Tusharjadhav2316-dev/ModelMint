import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CreateLeadInputSchema } from "@/lib/db/validation";
import type {
  Lead,
  LeadEmailStatus,
  LeadIntent,
  MonthlySpendBand,
} from "@/lib/types/database";

interface RawLeadRow {
  id: string;
  report_id: string | null;
  idempotency_key: string;
  email: string;
  company: string | null;
  role: string | null;
  monthly_spend_band: MonthlySpendBand | null;
  intent: LeadIntent;
  consent: true;
  email_status: LeadEmailStatus;
  created_at: string;
}

function mapLeadRow(row: RawLeadRow): Lead {
  return {
    id: row.id,
    reportId: row.report_id,
    idempotencyKey: row.idempotency_key,
    email: row.email,
    company: row.company,
    role: row.role,
    monthlySpendBand: row.monthly_spend_band,
    intent: row.intent,
    consent: row.consent,
    emailStatus: row.email_status,
    createdAt: row.created_at,
  };
}

export async function createPrivateLead(
  input: unknown,
  client?: SupabaseClient
): Promise<{ lead: Lead; replayed: boolean }> {
  const parsed = CreateLeadInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const { data: existing, error: lookupError } = await supabase
    .from("leads")
    .select(
      "id, report_id, idempotency_key, email, company, role, monthly_spend_band, intent, consent, email_status, created_at"
    )
    .eq("idempotency_key", parsed.idempotencyKey)
    .maybeSingle<RawLeadRow>();

  if (lookupError) {
    throw new Error(`Failed to check existing lead: ${lookupError.message}`);
  }

  if (existing) {
    return { lead: mapLeadRow(existing), replayed: true };
  }

  const { data, error } = await supabase
    .from("leads")
    .insert({
      report_id: parsed.reportId ?? null,
      idempotency_key: parsed.idempotencyKey,
      email: parsed.email,
      company: parsed.company ?? null,
      role: parsed.role ?? null,
      monthly_spend_band: parsed.monthlySpendBand ?? null,
      intent: parsed.intent,
      consent: parsed.consent,
    })
    .select(
      "id, report_id, idempotency_key, email, company, role, monthly_spend_band, intent, consent, email_status, created_at"
    )
    .single<RawLeadRow>();

  if (error) {
    throw new Error(`Failed to save private lead: ${error.message}`);
  }

  return { lead: mapLeadRow(data), replayed: false };
}
