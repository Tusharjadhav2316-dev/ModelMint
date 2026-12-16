import { NextResponse } from "next/server";

import "server-only";

import { getPublicReportBySlug } from "@/lib/db/reports";
import { createPrivateLead, updateLeadEmailStatus } from "@/lib/db/leads";
import { SubmitLeadRequestSchema } from "@/lib/db/validation";
import { sendLeadAcknowledgementEmail } from "@/lib/email/resend";
import {
  enforceIpRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";
import { isSupabaseServerConfigured } from "@/lib/supabase/env";
import type {
  LeadEmailStatusResponse,
  SubmitLeadErrorResponse,
} from "@/lib/types/leads";

function errorResponse(
  status: number,
  code: SubmitLeadErrorResponse["code"],
  error: string,
  retryable: boolean,
  headers?: Record<string, string>,
) {
  return NextResponse.json(
    { ok: false, code, error, retryable } satisfies SubmitLeadErrorResponse,
    { status, ...(headers ? { headers } : {}) },
  );
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rateDecision = await enforceIpRateLimit({
    ip: clientIp,
    scope: "lead-submit",
    limit: 5,
    windowSeconds: 600,
  });

  if (!rateDecision.allowed) {
    return errorResponse(
      429,
      "RATE_LIMITED",
      `Too many lead submissions from this IP. Please retry in ${rateDecision.retryAfterSeconds} seconds.`,
      true,
      {
        "Retry-After": String(rateDecision.retryAfterSeconds),
        "X-RateLimit-Limit": String(rateDecision.limit),
        "X-RateLimit-Remaining": String(rateDecision.remaining),
        "X-RateLimit-Reset": String(rateDecision.resetAtEpochSeconds),
      },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 1_048_576) {
    return errorResponse(413, "INVALID_REQUEST", "Request body is too large.", false);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_REQUEST", "Invalid JSON body.", false);
  }

  const parsed = SubmitLeadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid lead submission.", false);
  }

  const input = parsed.data;

  // Resolve an optional public report reference server-side. The anon client is
  // bound by RLS, so only published, non-expired reports resolve here.
  let reportId: string | null = null;
  if (input.reportSlug) {
    let report;
    try {
      report = await getPublicReportBySlug(input.reportSlug);
    } catch {
      return errorResponse(
        503,
        "LEADS_UNAVAILABLE",
        "Lead submission is temporarily unavailable.",
        true,
      );
    }
    if (!report) {
      return errorResponse(
        400,
        "INVALID_REQUEST",
        "The referenced report is invalid or no longer available.",
        false,
      );
    }
    reportId = report.id;
  }

  if (!isSupabaseServerConfigured()) {
    return errorResponse(
      503,
      "LEADS_UNAVAILABLE",
      "Lead submission is temporarily unavailable.",
      true,
    );
  }

  let saved;
  try {
    saved = await createPrivateLead({
      reportId,
      idempotencyKey: input.idempotencyKey,
      email: input.email.toLowerCase(),
      company: input.company,
      role: input.role,
      monthlySpendBand: input.monthlySpendBand,
      intent: input.intent,
      consent: true,
    });
  } catch {
    return errorResponse(
      502,
      "LEAD_SAVE_FAILED",
      "Your details could not be saved. Please try again.",
      true,
    );
  }

  const { lead, replayed } = saved;
  let emailStatus: LeadEmailStatusResponse;

  if (replayed) {
    // Never resend acknowledgement email for an idempotent replay.
    emailStatus =
      lead.emailStatus === "sent"
        ? "sent"
        : lead.emailStatus === "failed"
          ? "failed"
          : "unavailable";
  } else {
    const sendResult = await sendLeadAcknowledgementEmail({
      to: lead.email,
      idempotencyKey: lead.idempotencyKey,
    });
    emailStatus = sendResult;

    if (sendResult !== "unavailable") {
      try {
        await updateLeadEmailStatus(lead.id, sendResult);
      } catch {
        // The lead is already persisted; a status write failure must not
        // fail the submission or trigger a duplicate email.
      }
    }
  }

  return NextResponse.json({
    ok: true,
    leadStatus: "saved",
    emailStatus,
    replayed,
  });
}
