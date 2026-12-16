"use client";

import { useMemo, useRef, useState } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card, CardBody } from "@/components/ui/Card";
import type { PublishReportResponse } from "@/lib/types/reporting";
import type { WorkloadItem } from "@/lib/types/workload";

type WriteTtl = "5m" | "30m" | "1h" | "12h";

interface ShareReportPanelProps {
  workloads: WorkloadItem[];
  assumptions: {
    evaluationDate: string;
    routingEnabled: boolean;
    easyTrafficPercent: number;
    cacheWarmHitPercent: number;
    preferredWriteTtl: WriteTtl | undefined;
  };
  preferredWriteTtlExplicit: boolean;
}

type Phase = "idle" | "confirm" | "publishing" | "success" | "error";

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `fallback-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ShareReportPanel({
  workloads,
  assumptions,
  preferredWriteTtlExplicit,
}: ShareReportPanelProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<{
    slug: string;
    url: string;
    expiresAt: string;
    replayed: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const inFlightRef = useRef(false);

  const fingerprint = useMemo(
    () =>
      JSON.stringify({ workloads, assumptions, preferredWriteTtlExplicit }),
    [workloads, assumptions, preferredWriteTtlExplicit],
  );

  const [lastFingerprint, setLastFingerprint] = useState(fingerprint);
  if (lastFingerprint !== fingerprint) {
    setLastFingerprint(fingerprint);
    setPhase("idle");
    setError(null);
    setPublished(null);
    setCopied(false);
    setIdempotencyKey(makeIdempotencyKey());
  }

  async function publish() {
    if (inFlightRef.current || phase === "publishing") return;
    inFlightRef.current = true;
    setPhase("publishing");
    setError(null);
    try {
      const response = await fetch("/api/reports/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consentAccepted: true,
          idempotencyKey,
          workloads,
          assumptions: {
            ...assumptions,
            includePreferredWriteTtl: preferredWriteTtlExplicit,
          },
        }),
      });
      const payload = (await response.json()) as PublishReportResponse;
      if (!response.ok || !payload.ok) {
        const message =
          !payload.ok && payload.error
            ? payload.error
            : "The report could not be published. Please try again.";
        setError(message);
        setPhase("error");
        return;
      }
      setPublished(payload.report);
      setPhase("success");
    } catch {
      setError("The report could not be published. Please try again.");
      setPhase("error");
    } finally {
      inFlightRef.current = false;
    }
  }

  async function copyLink() {
    if (!published) return;
    try {
      await navigator.clipboard.writeText(published.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (phase === "success" && published) {
    return (
      <Card className="border-cherry/40">
        <CardBody className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge variant="cherry">Published</Badge>
            <h3 className="text-base font-semibold text-white">
              Public report ready
            </h3>
          </div>
          <p className="text-sm text-smoke-300">
            Anyone with this link can view the public report until{" "}
            {new Date(published.expiresAt).toISOString().slice(0, 10)}.
          </p>
          <label className="block text-xs font-medium text-smoke-300">
            Public URL
            <input
              readOnly
              value={published.url}
              className="mt-1 w-full rounded-md border border-smoke-700 bg-smoke-900 px-3 py-2 text-sm text-smoke-100"
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClasses({ variant: "primary" })}
              onClick={copyLink}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={published.url}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: "secondary" })}
            >
              Open report
            </a>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">Share report</h3>
          <p className="mt-1 text-sm text-smoke-300">
            Publish a privacy-safe public version of these optimization
            results.
          </p>
        </div>

        {phase === "idle" && (
          <button
            type="button"
            className={buttonClasses({ variant: "secondary" })}
            onClick={() => setPhase("confirm")}
          >
            Share report
          </button>
        )}

        {phase === "confirm" && (
          <div className="space-y-3 rounded-md border border-smoke-700 bg-smoke-950/60 p-3">
            <p className="text-sm text-smoke-200">
              This creates a public link containing only optimization outputs:
              aggregate monthly costs, verified savings, workload counts,
              model/provider labels, task types, and monthly request/token
              volumes.
            </p>
            <p className="text-sm text-smoke-300">
              It never includes your email, company, raw workload description,
              prompts, API keys, internal IDs, or private lead data.
            </p>
            {error && <p className="text-sm text-cherry-400">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClasses({ variant: "primary" })}
                onClick={publish}
              >
                Confirm &amp; publish
              </button>
              <button
                type="button"
                className={buttonClasses({ variant: "ghost" })}
                onClick={() => {
                  setPhase("idle");
                  setError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {phase === "publishing" && (
          <p className="text-sm text-smoke-300" role="status">
            Publishing report…
          </p>
        )}

        {phase === "error" && (
          <div className="space-y-3">
            <p className="text-sm text-cherry-400">{error}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClasses({ variant: "primary" })}
                onClick={() => setPhase("confirm")}
              >
                Try again
              </button>
              <button
                type="button"
                className={buttonClasses({ variant: "ghost" })}
                onClick={() => {
                  setPhase("idle");
                  setError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
