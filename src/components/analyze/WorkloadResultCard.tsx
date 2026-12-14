"use client";

import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  formatCompactNumber,
  formatPercent,
  formatSignedSavingsUsd,
  formatUsd,
} from "@/components/analyze/formatters";
import type { WorkloadCostAnalysis } from "@/lib/types/engine";

interface WorkloadResultCardProps {
  analysis: WorkloadCostAnalysis;
  index: number;
}

export function WorkloadResultCard({
  analysis,
  index,
}: WorkloadResultCardProps) {
  const isBaselineUnavailable = analysis.baselineStatus === "unavailable";
  const isRecommendationUnavailable =
    analysis.recommendationStatus === "unavailable";
  const savings = analysis.leverBreakdown?.totalVerifiedSavingsUsd ?? 0;
  const isUpgradeRequired =
    analysis.leverBreakdown !== null && savings < 0;

  return (
    <article
      aria-label={`Analysis for workload ${index + 1}: ${analysis.workloadName}`}
      className="surface-card relative overflow-hidden p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry-border)] to-transparent"
      />

      <div className="space-y-5">
        {/* Card Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {analysis.workloadName}
              </h3>
              <Badge variant="subtle" className="font-mono">
                <span>{analysis.taskType}</span>
              </Badge>
              <Badge variant="smoke" className="font-mono">
                <span>Min Quality: {analysis.requiredQualityBand}</span>
              </Badge>
            </div>
          </div>

          {!isBaselineUnavailable &&
            !isRecommendationUnavailable &&
            analysis.verifiedSavingsPercent !== null && (
              <Badge
                variant={isUpgradeRequired ? "cherry" : "smoke"}
                className="self-start font-mono"
              >
                <span>
                  {isUpgradeRequired
                    ? `Quality upgrade (+${formatUsd(Math.abs(savings))}/mo)`
                    : `${formatSignedSavingsUsd(savings)}/mo (${formatPercent(analysis.verifiedSavingsPercent)})`}
                </span>
              </Badge>
            )}
        </div>

        {/* Unavailable Baseline State */}
        {isBaselineUnavailable && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--accent-cherry)] bg-[var(--accent-cherry-glow)] p-4 text-xs text-[var(--text-primary)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">Baseline Cost Unavailable</p>
              <p className="text-[var(--text-muted)]">
                {analysis.baselineUnavailableReason}
              </p>
            </div>
          </div>
        )}

        {/* Current vs Recommended Comparison Strip */}
        {!isBaselineUnavailable && analysis.baselineCost && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-4">
              <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                Current Baseline
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {analysis.baselineModelName}
              </p>
              <p className="font-mono text-xs text-[var(--text-muted)]">
                Provider: {analysis.baselineProvider}
              </p>
              <p className="mt-2 font-mono text-lg font-bold text-[var(--text-primary)]">
                {formatUsd(analysis.baselineCost.totalCostUsd)}
                <span className="text-xs font-normal text-[var(--text-ash)]">
                  /mo
                </span>
              </p>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-ash)]">
                In: {formatUsd(analysis.baselineCost.inputCostUsd)} &middot; Out:{" "}
                {formatUsd(analysis.baselineCost.outputCostUsd)}
              </p>
            </div>

            {isRecommendationUnavailable ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] p-4 text-xs text-[var(--text-primary)]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-semibold">
                    No Eligible Recommendation Available
                  </p>
                  <p className="text-[var(--text-muted)]">
                    {analysis.recommendationUnavailableReason}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[var(--bg-deep)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                    Verified Recommendation
                  </p>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-[var(--accent-cherry)]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  {analysis.recommendedPrimaryModelName}
                </p>
                <p className="font-mono text-xs text-[var(--text-muted)]">
                  Provider: {analysis.recommendedPrimaryProvider}
                </p>
                <p className="mt-2 font-mono text-lg font-bold text-[var(--text-primary)]">
                  {formatUsd(analysis.verifiedOptimizedMonthlyUsd ?? 0)}
                  <span className="text-xs font-normal text-[var(--text-ash)]">
                    /mo
                  </span>
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                  {analysis.routing.applied
                    ? `${Math.round(analysis.routing.easyTrafficShare * 100)}% ${analysis.routing.easyModelName} + ${Math.round(analysis.routing.hardTrafficShare * 100)}% ${analysis.routing.hardModelName}`
                    : "100% traffic on recommended active model"}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Per-Workload 4-Lever Contributions & Routing Policy Detail */}
        {analysis.leverBreakdown && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Downgrade
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    analysis.leverBreakdown.modelDowngradeDeltaUsd,
                  )}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Routing Split
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    analysis.leverBreakdown.qualityRoutingDeltaUsd,
                  )}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  Caching
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    analysis.leverBreakdown.promptCachingDeltaUsd,
                  )}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-ash)]">
                  24h Batch
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {formatSignedSavingsUsd(
                    analysis.leverBreakdown.batchProcessingDeltaUsd,
                  )}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              <CheckCircle2
                className="mr-1.5 inline-block h-3.5 w-3.5 text-[var(--accent-cherry)]"
                aria-hidden="true"
              />
              {analysis.routing.reason}
            </p>
          </div>
        )}

        {/* Top 3 Eligible Alternatives Table */}
        {analysis.topOptions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Top Eligible Active Alternatives (Standard Monthly Cost)
            </h4>
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">
                  Top three quality-eligible model alternatives for{" "}
                  {analysis.workloadName}
                </caption>
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-deep)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th scope="col" className="px-3 py-2">
                      Model &amp; Provider
                    </th>
                    <th scope="col" className="px-3 py-2">
                      Band &amp; Context
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Monthly Std
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      vs Baseline
                    </th>
                    <th scope="col" className="px-3 py-2">
                      Evidence &amp; Limitations
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                  {analysis.topOptions.map((option) => (
                    <tr key={option.modelId}>
                      <td className="px-3 py-2.5 align-top">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {option.displayName}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-ash)]">
                          {option.providerDisplayName} &middot;{" "}
                          {option.apiModelId}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 align-top font-mono">
                        <Badge variant="subtle" className="mb-1">
                          <span>{option.qualityBand}</span>
                        </Badge>
                        <p className="text-[11px] text-[var(--text-ash)]">
                          {option.contextWindowTokens
                            ? `${formatCompactNumber(option.contextWindowTokens)} ctx`
                            : "Unverified"}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-right align-top font-mono font-semibold text-[var(--text-primary)]">
                        {formatUsd(option.estimatedMonthlyUsd)}
                      </td>
                      <td className="px-3 py-2.5 text-right align-top font-mono">
                        <span
                          className={
                            option.estimatedMonthlySavingsVsBaselineUsd < 0
                              ? "text-[var(--accent-cherry)]"
                              : "text-[var(--text-primary)]"
                          }
                        >
                          {formatSignedSavingsUsd(
                            option.estimatedMonthlySavingsVsBaselineUsd,
                          )}
                        </span>
                        <p className="text-[11px] text-[var(--text-ash)]">
                          ({formatPercent(option.savingsPercentVsBaseline)})
                        </p>
                      </td>
                      <td className="max-w-xs px-3 py-2.5 align-top text-[11px] leading-relaxed text-[var(--text-muted)]">
                        <p>{option.tradeoffNote}</p>
                        <p className="mt-1 text-[var(--text-ash)]">
                          Trade-off: {option.limitations}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Warnings & Engine Notes */}
        {(analysis.warnings.length > 0 || analysis.notes.length > 0) && (
          <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3 text-[11px] text-[var(--text-muted)]">
            {analysis.warnings.map((warning, i) => (
              <p key={`w-${i}`} className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-cherry)]"
                  aria-hidden="true"
                />
                <span>{warning}</span>
              </p>
            ))}
            {analysis.notes.map((note, i) => (
              <p key={`n-${i}`} className="flex items-start gap-2">
                <Info
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-ash)]"
                  aria-hidden="true"
                />
                <span>{note}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
