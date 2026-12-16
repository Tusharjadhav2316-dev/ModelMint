import { NextResponse } from "next/server";

import "server-only";

import { evaluatePortfolio } from "@/lib/engine/costEngine";
import type { CostEngineOptions } from "@/lib/types/engine";
import { getPublicAppUrl } from "@/lib/reports/appUrl";
import {
  buildPublicReportSnapshot,
  generatePublicReportSlug,
  PublishReportRequestSchema,
} from "@/lib/reports/publicSnapshot";
import { publishPublicReport } from "@/lib/db/reports";
import {
  enforceIpRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";
import { isSupabaseServerConfigured } from "@/lib/supabase/env";
import type { PublishReportErrorResponse } from "@/lib/types/reporting";

function errorResponse(
  status: number,
  code: PublishReportErrorResponse["code"],
  error: string,
  retryable: boolean,
  headers?: Record<string, string>,
) {
  return NextResponse.json(
    { ok: false, code, error, retryable } satisfies PublishReportErrorResponse,
    { status, ...(headers ? { headers } : {}) },
  );
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rateDecision = await enforceIpRateLimit({
    ip: clientIp,
    scope: "report-publish",
    limit: 5,
    windowSeconds: 60,
  });

  if (!rateDecision.allowed) {
    return errorResponse(
      429,
      "RATE_LIMITED",
      `Too many report publishing requests from this IP. Please retry in ${rateDecision.retryAfterSeconds} seconds.`,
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

  const parsed = PublishReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid publish request.", false);
  }

  const { workloads, assumptions, idempotencyKey } = parsed.data;
  const evaluationDate = assumptions.evaluationDate?.trim();
  const options: CostEngineOptions = {
    evaluationDate: evaluationDate && evaluationDate.length > 0 ? evaluationDate : undefined,
    routingPolicy: {
      enabled: assumptions.routingEnabled,
      easyTrafficShare: assumptions.easyTrafficPercent / 100,
    },
    cachingPolicy: {
      warmHitShareOfPrefix: assumptions.cacheWarmHitPercent / 100,
      ...(assumptions.includePreferredWriteTtl === true &&
      assumptions.preferredWriteTtl
        ? { preferredWriteTtl: assumptions.preferredWriteTtl }
        : {}),
    },
  };

  let portfolio;
  try {
    portfolio = evaluatePortfolio(workloads, options);
  } catch {
    return errorResponse(422, "REPORT_NOT_PUBLISHABLE", "Workload assumptions are not publishable.", false);
  }

  if (
    portfolio.status !== "complete" ||
    portfolio.calculableWorkloadCount !== portfolio.workloadCount ||
    portfolio.workloadCount === 0
  ) {
    return errorResponse(
      422,
      "REPORT_NOT_PUBLISHABLE",
      "Only complete optimization portfolios can be published.",
      false,
    );
  }

  if (!isSupabaseServerConfigured()) {
    return errorResponse(
      503,
      "REPORTS_UNAVAILABLE",
      "Public report publishing is temporarily unavailable.",
      false,
    );
  }

  try {
    const appUrl = getPublicAppUrl();
    const snapshot = buildPublicReportSnapshot(workloads, portfolio);
    const slug = generatePublicReportSlug();
    const published = await publishPublicReport({
      slug,
      publicSnapshot: snapshot,
      catalogVersion: snapshot.catalogVersion,
      consentAcceptedAt: new Date().toISOString(),
      idempotencyKey,
      expiresInDays: 90,
    });

    return NextResponse.json({
      ok: true,
      report: {
        slug: published.slug,
        url: `${appUrl}/r/${published.slug}`,
        expiresAt: published.expiresAt,
        replayed: published.replayed,
      },
    });
  } catch {
    return errorResponse(
      502,
      "PUBLISH_FAILED",
      "The report could not be published. Please try again.",
      true,
    );
  }
}
