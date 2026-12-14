import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_WORKLOAD_DESCRIPTION_CHARS } from "@/lib/ai/geminiConfig";
import { extractWorkloadsFromDescription } from "@/lib/ai/geminiExtractor";
import {
  enforceIpRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";
import type { WorkloadParseErrorResponse } from "@/lib/types/ai";

const ParseBodySchema = z
  .object({
    description: z.string({
      error: "Request body must contain a string 'description' field.",
    }),
  })
  .strict();

function errorJson(
  status: number,
  body: WorkloadParseErrorResponse,
  headers?: Record<string, string>,
) {
  return NextResponse.json(body, { status, headers });
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rateDecision = await enforceIpRateLimit({
    ip: clientIp,
    scope: "workload-parse",
    limit: 10,
    windowSeconds: 60,
  });

  const rateHeaders: Record<string, string> = {
    "X-RateLimit-Limit": String(rateDecision.limit),
    "X-RateLimit-Remaining": String(rateDecision.remaining),
    "X-RateLimit-Reset": String(rateDecision.resetAtEpochSeconds),
  };

  if (!rateDecision.allowed) {
    return errorJson(
      429,
      {
        ok: false,
        code: "RATE_LIMITED",
        error: `Too many AI extraction requests from this IP. Please retry in ${rateDecision.retryAfterSeconds} seconds or use manual entry below.`,
        retryable: true,
      },
      {
        ...rateHeaders,
        "Retry-After": String(rateDecision.retryAfterSeconds),
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorJson(
      400,
      {
        ok: false,
        code: "INVALID_REQUEST",
        error: "Request body must be valid JSON.",
        retryable: false,
      },
      rateHeaders,
    );
  }

  const parsedBody = ParseBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return errorJson(
      400,
      {
        ok: false,
        code: "INVALID_REQUEST",
        error:
          parsedBody.error.issues[0]?.message ??
          "Invalid request payload. Expected { description: string }.",
        retryable: false,
      },
      rateHeaders,
    );
  }

  const description = parsedBody.data.description.trim();
  if (description.length === 0) {
    return errorJson(
      400,
      {
        ok: false,
        code: "INVALID_REQUEST",
        error: "Please enter a workload description before running AI extraction.",
        retryable: false,
      },
      rateHeaders,
    );
  }

  if (description.length > MAX_WORKLOAD_DESCRIPTION_CHARS) {
    return errorJson(
      400,
      {
        ok: false,
        code: "INPUT_TOO_LONG",
        error: `Workload description must be ${MAX_WORKLOAD_DESCRIPTION_CHARS.toLocaleString()} characters or fewer.`,
        retryable: false,
      },
      rateHeaders,
    );
  }

  const outcome = await extractWorkloadsFromDescription(description);
  return NextResponse.json(outcome.body, {
    status: outcome.status,
    headers: rateHeaders,
  });
}
