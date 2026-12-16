"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card, CardBody } from "@/components/ui/Card";
import type { LeadIntent, MonthlySpendBand } from "@/lib/types/database";
import type { SubmitLeadResponse } from "@/lib/types/leads";

interface LeadCapturePanelProps {
  reportSlug?: string;
  intent?: LeadIntent;
}

const SPEND_BAND_OPTIONS: { value: MonthlySpendBand; label: string }[] = [
  { value: "under_100", label: "Under $100 / month" },
  { value: "100_500", label: "$100 – $500 / month" },
  { value: "500_2000", label: "$500 – $2,000 / month" },
  { value: "2000_10000", label: "$2,000 – $10,000 / month" },
  { value: "over_10000", label: "Over $10,000 / month" },
];

const INPUT_CLASSES =
  "mt-1 w-full rounded-md border border-smoke-700 bg-smoke-900 px-3 py-2 text-sm text-smoke-100 placeholder:text-smoke-500 focus:border-cherry/60 focus:outline-none";

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

type Phase = "idle" | "submitting" | "success" | "error";

export function LeadCapturePanel({
  reportSlug,
  intent = "report_email",
}: LeadCapturePanelProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<
    "sent" | "failed" | "unavailable" | null
  >(null);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<MonthlySpendBand | "">("");
  const [consent, setConsent] = useState(false);
  const [idempotencyKey] = useState(makeIdempotencyKey);
  const inFlightRef = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || phase === "submitting") return;

    if (!consent) {
      setError("Please confirm we may contact you about your results.");
      setPhase("error");
      return;
    }

    inFlightRef.current = true;
    setPhase("submitting");
    setError(null);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          company: company.trim(),
          role: role.trim(),
          monthlySpendBand: spendBand,
          intent,
          consent: true,
          idempotencyKey,
          ...(reportSlug ? { reportSlug } : {}),
        }),
      });
      const payload = (await response.json()) as SubmitLeadResponse;

      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok && payload.error
            ? payload.error
            : "Your details could not be saved. Please try again.",
        );
        setPhase("error");
        return;
      }

      setEmailStatus(payload.emailStatus);
      setPhase("success");
    } catch {
      setError("Your details could not be saved. Please try again.");
      setPhase("error");
    } finally {
      inFlightRef.current = false;
    }
  }

  if (phase === "success") {
    return (
      <Card className="border-cherry/40">
        <CardBody className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="cherry">Request received</Badge>
            <h3 className="text-base font-semibold text-white">
              Thanks — we have your details
            </h3>
          </div>
          <p className="text-sm text-smoke-300">
            {emailStatus === "sent"
              ? "A confirmation email is on its way to your inbox."
              : emailStatus === "failed"
                ? "Your request was saved, but the confirmation email could not be sent right now."
                : "Your request was saved. Email confirmation is currently unavailable, but our team can still follow up."}
          </p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card id="lead-capture">
      <CardBody className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            Let&apos;s make your AI spend more efficient.
          </h3>
          <p className="mt-1 text-sm text-smoke-300">
            Share a few details and our team can help you explore your
            optimization opportunities.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate={false}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-smoke-300">
              Work email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={INPUT_CLASSES}
                placeholder="you@company.com"
              />
            </label>
            <label className="block text-xs font-medium text-smoke-300">
              Company name
              <input
                type="text"
                required
                autoComplete="organization"
                maxLength={160}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                className={INPUT_CLASSES}
                placeholder="Acme Inc."
              />
            </label>
            <label className="block text-xs font-medium text-smoke-300">
              Role
              <input
                type="text"
                required
                autoComplete="organization-title"
                maxLength={120}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className={INPUT_CLASSES}
                placeholder="Engineering lead"
              />
            </label>
            <label className="block text-xs font-medium text-smoke-300">
              Monthly AI spend
              <select
                required
                value={spendBand}
                onChange={(event) =>
                  setSpendBand(event.target.value as MonthlySpendBand | "")
                }
                className={INPUT_CLASSES}
              >
                <option value="" disabled>
                  Select a range
                </option>
                {SPEND_BAND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-start gap-2 text-xs text-smoke-300">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent-cherry)]"
            />
            <span>
              I agree that ModelMint may contact me about my optimization
              results. This is separate from publishing a public report.
            </span>
          </label>

          {phase === "error" && error && (
            <p className="text-sm text-cherry-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={phase === "submitting"}
              className={buttonClasses({ variant: "primary" })}
            >
              {phase === "submitting" ? "Submitting…" : "Request follow-up"}
            </button>
            {phase === "error" && (
              <button
                type="button"
                className={buttonClasses({ variant: "ghost" })}
                onClick={() => {
                  setPhase("idle");
                  setError(null);
                }}
              >
                Dismiss
              </button>
            )}
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
