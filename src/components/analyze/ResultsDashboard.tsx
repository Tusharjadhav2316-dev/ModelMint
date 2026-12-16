"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Calendar,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import {
  formatPercent,
  formatSignedSavingsUsd,
  formatUsd,
} from "@/components/analyze/formatters";
import { OptimizationBreakdownChart } from "@/components/analyze/OptimizationBreakdownChart";
import { WorkloadResultCard } from "@/components/analyze/WorkloadResultCard";
import type { CachingPolicy, PortfolioCostAnalysis } from "@/lib/types/engine";
import type { WorkloadItem } from "@/lib/types/workload";
import { LeadCapturePanel } from "@/components/analyze/LeadCapturePanel";
import { ShareReportPanel } from "@/components/analyze/ShareReportPanel";

export interface AssumptionControlState {
  evaluationDate: string;
  routingEnabled: boolean;
  easyTrafficPercent: number;
  cacheWarmHitPercent: number;
  preferredWriteTtl: CachingPolicy["preferredWriteTtl"];
}

interface ResultsDashboardProps {
  portfolio: PortfolioCostAnalysis;
  workloads: WorkloadItem[];
  preferredWriteTtlExplicit: boolean;
  assumptions: AssumptionControlState;
  hasUnappliedAssumptionChanges: boolean;
  onAssumptionsChange: (next: AssumptionControlState) => void;
  onRerunAnalysis: () => void;
  onBackToEdit: () => void;
}

export function ResultsDashboard({
  portfolio,
  workloads,
  preferredWriteTtlExplicit,
  assumptions,
  hasUnappliedAssumptionChanges,
  onAssumptionsChange,
  onRerunAnalysis,
  onBackToEdit,
}: ResultsDashboardProps) {
  const isPartial = portfolio.status === "partial";
  const isUnavailable = portfolio.status === "unavailable";
  const isComplete = portfolio.status === "complete";
  const isNetNegative = portfolio.totalVerifiedMonthlySavingsUsd < 0;

  return (
    <div className="space-y-8">
      {/* Top Action Bar & Status */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isComplete ? "cherry" : "smoke"}>
              <span>
                {isComplete
                  ? "Verified Analysis Complete"
                  : isPartial
                    ? "Partial Portfolio Analysis"
                    : "Analysis Unavailable"}
              </span>
            </Badge>
            <Badge variant="subtle" className="font-mono">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              <span>
                Eval Date:{" "}
                {portfolio.evaluatedAtDate ?? "Omitted (schedule-strict)"}
              </span>
            </Badge>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Cost Optimization Results
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onBackToEdit}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Edit Workloads</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onRerunAnalysis}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Re-run Analysis</span>
          </Button>
        </div>
      </section>

      {/* Partial or Unavailable Warning Banner */}
      {(isPartial || isUnavailable) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--accent-cherry)] bg-[var(--accent-cherry-glow)] p-4 text-xs text-[var(--text-primary)] sm:p-5"
        >
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-cherry)]"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <p className="text-sm font-semibold">
              {isPartial
                ? `Partial Results: ${portfolio.calculableWorkloadCount} of ${portfolio.workloadCount} workloads calculated.`
                : "Portfolio Cost Analysis Unavailable"}
            </p>
            <p className="text-[var(--text-muted)]">
              {isPartial
                ? "Unavailable workloads are excluded from aggregate totals rather than treated as zero cost. Review the warnings below or return to edit your inputs."
                : "None of the submitted workloads could be resolved deterministically with verified pricing and candidates."}
            </p>
            {portfolio.warnings.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-[var(--text-primary)]">
                {portfolio.warnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Results Overview KPI Strip */}
      {!isUnavailable && (
        <section
          aria-label="Portfolio cost overview metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="surface-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
              Current Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {formatUsd(portfolio.totalBaselineMonthlyUsd)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-ash)]">
              Verified standard baseline
            </p>
          </div>

          <div className="surface-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
              Verified Optimized Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {formatUsd(portfolio.totalVerifiedOptimizedMonthlyUsd)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-ash)]">
              Public provider rates only
            </p>
          </div>

          <div className="surface-card border-[var(--accent-cherry-border)] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
              {isNetNegative
                ? "Verified Monthly Increase"
                : "Verified Monthly Savings"}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--accent-cherry)]">
              {formatSignedSavingsUsd(portfolio.totalVerifiedMonthlySavingsUsd)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-ash)]">
              {isNetNegative
                ? "Quality floor requires upgrade"
                : "Baseline minus verified optimized"}
            </p>
          </div>

          <div className="surface-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
              Annualized Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {formatSignedSavingsUsd(portfolio.totalVerifiedAnnualSavingsUsd)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-ash)]">
              12 &times; verified monthly delta
            </p>
          </div>

          <div className="surface-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
              Savings Percentage
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {formatPercent(portfolio.totalVerifiedSavingsPercent)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-ash)]">
              Of calculable baseline spend
            </p>
          </div>
        </section>
      )}

      {/* Separate Hypothetical Meterline 20% Illustrative Scenario */}
      {!isUnavailable && (
        <section
          aria-label="Hypothetical Meterline committed-capacity scenario"
          className="rounded-[var(--radius-lg)] border border-dashed border-[var(--accent-cherry-border)] bg-[var(--bg-deep)] p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="subtle">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Hypothetical Scenario &middot; Not Verified Pricing</span>
                </Badge>
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Illustrative 20% Meterline Committed-Capacity Discount
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
                {portfolio.illustrativeMeterline.disclaimer}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:shrink-0">
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Illustrative Spend
                </p>
                <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)]">
                  {formatUsd(
                    portfolio.illustrativeMeterline.postDiscountMonthlyUsd,
                  )}
                  /mo
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Extra 20% Delta
                </p>
                <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)]">
                  +
                  {formatUsd(
                    portfolio.illustrativeMeterline.incrementalSavingsUsd,
                  )}
                  /mo
                </p>
              </div>
              <div className="col-span-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 sm:col-span-1">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Combined Delta
                </p>
                <p className="mt-1 font-mono text-base font-bold text-[var(--text-muted)]">
                  {formatSignedSavingsUsd(
                    portfolio.illustrativeMeterline
                      .combinedSavingsVsBaselineUsd,
                  )}
                  /mo
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {isComplete && (
        <ShareReportPanel
          workloads={workloads}
          assumptions={assumptions}
          preferredWriteTtlExplicit={preferredWriteTtlExplicit}
        />
      )}

      {isComplete && (
        <LeadCapturePanel
          intent={
            portfolio.suggestedCtaTier === "meterline_consult"
              ? "meterline_consult"
              : portfolio.suggestedCtaTier === "price_alert"
                ? "price_alert"
                : "report_email"
          }
        />
      )}

      {/* Optimization Breakdown Chart */}
      {!isUnavailable && <OptimizationBreakdownChart portfolio={portfolio} />}

      {/* Assumption Transparency & Interactive Adjustment Panel */}
      <section
        aria-label="Modeling assumptions and reanalysis controls"
        className="surface-card p-5 sm:p-6"
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <SlidersHorizontal
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Heuristic Assumptions &amp; Schedule Parameters
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Adjust routing or cache-hit heuristics below and re-run to
                  inspect sensitivity. These defaults are unmeasured estimates,
                  not guaranteed provider behavior.
                </p>
              </div>
            </div>
            {hasUnappliedAssumptionChanges && (
              <Badge variant="cherry">
                <span>Assumptions modified &mdash; click Re-run Analysis</span>
              </Badge>
            )}
          </div>

          <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-4 text-xs leading-relaxed text-[var(--text-muted)] md:grid-cols-2">
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Routing Split Heuristic
              </p>
              <p className="mt-1">{portfolio.routingPolicy.assumptionSource}</p>
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Prompt Cache &amp; 24h Batch Heuristic
              </p>
              <p className="mt-1">{portfolio.cachingPolicy.assumptionSource}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="results-eval-date"
                className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                Pricing Evaluation Date
              </label>
              <input
                id="results-eval-date"
                type="date"
                value={assumptions.evaluationDate}
                onChange={(e) =>
                  onAssumptionsChange({
                    ...assumptions,
                    evaluationDate: e.target.value,
                  })
                }
                className="focus-ring w-full rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="results-easy-share"
                  className="font-medium uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Easy Routing Split
                </label>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {assumptions.routingEnabled
                    ? `${assumptions.easyTrafficPercent}%`
                    : "Disabled"}
                </span>
              </div>
              <input
                id="results-easy-share"
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!assumptions.routingEnabled}
                value={assumptions.easyTrafficPercent}
                onChange={(e) =>
                  onAssumptionsChange({
                    ...assumptions,
                    easyTrafficPercent: Number(e.target.value),
                  })
                }
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-cherry)] disabled:opacity-40"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={assumptions.routingEnabled}
                  onChange={(e) =>
                    onAssumptionsChange({
                      ...assumptions,
                      routingEnabled: e.target.checked,
                    })
                  }
                  className="accent-[var(--accent-cherry)]"
                />
                <span>Enable conservative split routing</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="results-cache-hit"
                  className="font-medium uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Warm Cache Hit Share
                </label>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {assumptions.cacheWarmHitPercent}%
                </span>
              </div>
              <input
                id="results-cache-hit"
                type="range"
                min={0}
                max={100}
                step={5}
                value={assumptions.cacheWarmHitPercent}
                onChange={(e) =>
                  onAssumptionsChange({
                    ...assumptions,
                    cacheWarmHitPercent: Number(e.target.value),
                  })
                }
                className="h-1.5 w-full cursor-pointer accent-[var(--accent-cherry)]"
              />
              <p className="text-[11px] text-[var(--text-ash)]">
                Applied only to repeated-prefix tokens
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="results-write-ttl"
                className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                Preferred Cache Write TTL
              </label>
              <select
                id="results-write-ttl"
                value={assumptions.preferredWriteTtl}
                onChange={(e) =>
                  onAssumptionsChange({
                    ...assumptions,
                    preferredWriteTtl: e.target
                      .value as CachingPolicy["preferredWriteTtl"],
                  })
                }
                className="focus-ring w-full rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              >
                <option value="5m">5m (Anthropic / Short burst)</option>
                <option value="30m">30m (OpenAI standard)</option>
                <option value="1h">1h (Anthropic extended)</option>
                <option value="12h">12h (Long retention if verified)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={onRerunAnalysis}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Re-run Analysis with Assumptions</span>
            </Button>
          </div>
        </div>
      </section>

      {/* Per-Workload Breakdown List */}
      <section aria-label="Per-workload optimization details" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Per-Workload Recommendations ({portfolio.workloads.length})
          </h2>
        </div>
        <div className="space-y-5">
          {portfolio.workloads.map((analysis, idx) => (
            <WorkloadResultCard
              key={analysis.workloadId}
              analysis={analysis}
              index={idx}
            />
          ))}
        </div>
      </section>

      {/* Honest Outcome-Driven CTA Section */}
      <section aria-label="Recommended next steps">
        {!isComplete ? (
          <div className="surface-card flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-cherry)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Resolve Incomplete Workloads First
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  One or more workloads failed deterministic pricing or
                  candidate checks, so commercial recommendations are withheld
                  until every workload resolves cleanly.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onBackToEdit}
            >
              <span>Return to Workload Editor</span>
            </Button>
          </div>
        ) : portfolio.suggestedCtaTier === "meterline_consult" ? (
          <div className="slab-3d flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Badge variant="cherry">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>High-Savings Portfolio (&gt; $1,000/mo)</span>
              </Badge>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Meterline Architecture &amp; Committed-Capacity Consultation
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
                Your verified savings exceed{" "}
                <span className="font-mono text-[var(--text-primary)]">
                  $1,000/mo
                </span>
                . Meterline engineers can help validate quality-gated routing
                and committed-capacity options — request follow-up below.
              </p>
            </div>
            <a
              href="#lead-capture"
              className={`${buttonClasses({ variant: "primary" })} shrink-0`}
            >
              <span>Request Meterline consultation</span>
            </a>
          </div>
        ) : portfolio.suggestedCtaTier === "price_alert" ? (
          <div className="surface-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Badge variant="smoke">
                <Bell className="h-3 w-3" aria-hidden="true" />
                <span>
                  {portfolio.totalBaselineMonthlyUsd < 50
                    ? "Low Monthly Spend (< $50/mo)"
                    : "Already Quality/Cost Optimal"}
                </span>
              </Badge>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Monitor Future Model Price Drops
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
                {portfolio.totalVerifiedMonthlySavingsUsd <= 0
                  ? "No cheaper verified model currently outperforms your setup at the required quality band. Track future official pricing reductions."
                  : "Your current spend is under $50/month, so switching models yields minimal net gain today. Get notified when official provider tiers drop."}
              </p>
            </div>
            <a
              href="#lead-capture"
              className={`${buttonClasses({ variant: "secondary" })} shrink-0`}
            >
              <span>Get price-drop alerts</span>
            </a>
          </div>
        ) : (
          <div className="surface-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Badge variant="subtle">
                <span>Optimization Ready</span>
              </Badge>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Export &amp; Share Your Optimization Snapshot
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
                Your verified optimization totals{" "}
                <span className="font-mono text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    portfolio.totalVerifiedMonthlySavingsUsd,
                  )}
                  /mo
                </span>
                . Share your verified optimization totals{" "}
                <span className="font-mono text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    portfolio.totalVerifiedMonthlySavingsUsd,
                  )}
                  /mo
                </span>{" "}
                above, or publish a privacy-safe public report with the Share
                report panel.
              </p>
            </div>
            <a
              href="#lead-capture"
              className={`${buttonClasses({ variant: "secondary" })} shrink-0`}
            >
              <span>Get optimization follow-up</span>
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
