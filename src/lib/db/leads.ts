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

const LEAD_COLUMNS =
  "id, report_id, idempotency_key, email, company, role, monthly_spend_band, intent, consent, email_status, created_at";

async function findLeadByIdempotencyKey(
  supabase: SupabaseClient,
  idempotencyKey: string
): Promise<Lead | null> {
  const { data, error } = await supabase
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle<RawLeadRow>();

  if (error) {
    throw new Error(`Failed to check existing lead: ${error.message}`);
  }
  return data ? mapLeadRow(data) : null;
}

export async function createPrivateLead(
  input: unknown,
  client?: SupabaseClient
): Promise<{ lead: Lead; replayed: boolean }> {
  const parsed = CreateLeadInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const existing = await findLeadByIdempotencyKey(
    supabase,
    parsed.idempotencyKey
  );
  if (existing) {
    return { lead: existing, replayed: true };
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
    .select(LEAD_COLUMNS)
    .single<RawLeadRow>();

  if (error) {
    // Concurrent submissions can race past the pre-check; the unique index on
    // idempotency_key is the authoritative guard, so treat 23505 as a replay.
    if (error.code === "23505") {
      const replayed = await findLeadByIdempotencyKey(
        supabase,
        parsed.idempotencyKey
      );
      if (replayed) {
        return { lead: replayed, replayed: true };
      }
    }
    throw new Error(`Failed to save private lead: ${error.message}`);
  }

  return { lead: mapLeadRow(data), replayed: false };
}

export async function updateLeadEmailStatus(
  leadId: string,
  emailStatus: Exclude<LeadEmailStatus, "not_requested">,
  client?: SupabaseClient
): Promise<void> {
  const supabase = client ?? createServerSupabaseClient();
  const { error } = await supabase
    .from("leads")
    .update({ email_status: emailStatus })
    .eq("id", leadId);

  if (error) {
    throw new Error(`Failed to update lead email status: ${error.message}`);
  }
}
