import type { SupabaseClient } from "@supabase/supabase-js";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  PublishPublicReportInputSchema,
  PublicReportSnapshotSchema,
  ReportSlugSchema,
} from "@/lib/db/validation";
import type { PublicReport, PublishReportResult } from "@/lib/types/database";

interface RawPublicReportRow {
  id: string;
  slug: string;
  public_snapshot: unknown;
  created_at: string;
  expires_at: string;
}

interface RawPublishRpcRow {
  id: string;
  slug: string;
  is_published: boolean;
  created_at: string;
  expires_at: string;
  replayed: boolean;
}

export function mapPublicReportRow(row: RawPublicReportRow): PublicReport {
  const validSlug = ReportSlugSchema.parse(row.slug);
  const validSnapshot = PublicReportSnapshotSchema.parse(row.public_snapshot);

  return {
    id: row.id,
    slug: validSlug,
    publicSnapshot: validSnapshot,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export async function getPublicReportBySlug(
  slug: string,
  client?: SupabaseClient
): Promise<PublicReport | null> {
  const parsedSlug = ReportSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    return null;
  }

  const supabase = client ?? createPublicSupabaseClient();

  const { data, error } = await supabase
    .from("reports")
    .select("id, slug, public_snapshot, created_at, expires_at")
    .eq("slug", parsedSlug.data)
    .maybeSingle<RawPublicReportRow>();

  if (error) {
    throw new Error(`Failed to fetch public report: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  return mapPublicReportRow(data);
}

export async function publishPublicReport(
  input: unknown,
  client?: SupabaseClient
): Promise<PublishReportResult> {
  const parsed = PublishPublicReportInputSchema.parse(input);
  const supabase = client ?? createServerSupabaseClient();

  const { data, error } = await supabase.rpc("publish_public_report", {
    p_slug: parsed.slug,
    p_public_snapshot: parsed.publicSnapshot,
    p_catalog_version: parsed.catalogVersion,
    p_consent_accepted_at: parsed.consentAcceptedAt,
    p_idempotency_key: parsed.idempotencyKey,
    p_expires_in_days: parsed.expiresInDays,
  });

  if (error) {
    throw new Error(`Failed to publish public report: ${error.message}`);
  }

  const row = Array.isArray(data)
    ? (data[0] as RawPublishRpcRow | undefined)
    : (data as RawPublishRpcRow | null);

  if (!row) {
    throw new Error("publish_public_report returned no record");
  }

  return {
    id: row.id,
    slug: row.slug,
    isPublished: row.is_published,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    replayed: row.replayed,
  };
}
