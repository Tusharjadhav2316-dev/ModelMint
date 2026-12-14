"use client";

import {
  formatPercent,
  formatSignedSavingsUsd,
  formatUsd,
} from "@/components/analyze/formatters";
import type { PortfolioCostAnalysis } from "@/lib/types/engine";

interface OptimizationBreakdownChartProps {
  portfolio: PortfolioCostAnalysis;
}

export function OptimizationBreakdownChart({
  portfolio,
}: OptimizationBreakdownChartProps) {
  const {
    totalBaselineMonthlyUsd,
    totalVerifiedOptimizedMonthlyUsd,
    totalVerifiedMonthlySavingsUsd,
    aggregatedLevers,
    illustrativeMeterline,
  } = portfolio;

  const leverRows = [
    {
      id: "downgrade",
      label: "Model Downgrade / Baseline Adjustment",
      delta: aggregatedLevers.modelDowngradeDeltaUsd,
      barColor: "bg-[var(--accent-cherry)]",
      description:
        "100% traffic shift from baseline to primary quality-eligible model (negative if upgrade needed).",
    },
    {
      id: "routing",
      label: "Quality-Aware Routing Split",
      delta: aggregatedLevers.qualityRoutingDeltaUsd,
      barColor: "bg-[#f43f5e]",
      description:
        "Routes the configured easy-request share to a lower-cost model while retaining higher tier on complex traffic.",
    },
    {
      id: "caching",
      label: "Prompt Caching",
      delta: aggregatedLevers.promptCachingDeltaUsd,
      barColor: "bg-[#a3a3a3]",
      description:
        "Applies verified cache read & write rates strictly where repeated prefixes satisfy minimum token thresholds.",
    },
    {
      id: "batch",
      label: "24-Hour Batch Processing",
      delta: aggregatedLevers.batchProcessingDeltaUsd,
      barColor: "bg-[#737373]",
      description:
        "Applies verified batch discounts exclusively to the 24h-deferrable uncached slice (plus verified stackable residual).",
    },
  ];

  const maxAbsoluteSpend = Math.max(
    totalBaselineMonthlyUsd,
    totalVerifiedOptimizedMonthlyUsd,
    illustrativeMeterline.postDiscountMonthlyUsd,
    1,
  );

  const maxLeverMagnitude = Math.max(
    ...leverRows.map((row) => Math.abs(row.delta)),
    Math.abs(totalVerifiedMonthlySavingsUsd),
    1,
  );

  const positiveSavingsDenominator = leverRows.reduce(
    (sum, row) => sum + Math.max(0, row.delta),
    0,
  );

  const spendBars = [
    {
      id: "baseline",
      label: "Current Monthly Spend",
      amount: totalBaselineMonthlyUsd,
      barClass: "bg-[#737373]",
      tag: "Baseline",
    },
    {
      id: "verified",
      label: "Verified Optimized Spend",
      amount: totalVerifiedOptimizedMonthlyUsd,
      barClass: "bg-[var(--accent-cherry)]",
      tag: "Verified Providers",
    },
    {
      id: "meterline",
      label: "Meterline 20% Illustrative Scenario",
      amount: illustrativeMeterline.postDiscountMonthlyUsd,
      barClass:
        "bg-[linear-gradient(90deg,var(--accent-cherry-deep)_0%,var(--accent-cherry)_100%)] opacity-75",
      tag: "Hypothetical",
    },
  ];

  return (
    <section
      aria-label="Optimization savings breakdown"
      className="surface-card relative overflow-hidden p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry-border)] to-transparent"
      />

      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Optimization Breakdown &amp; Spend Comparison
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Direct output from the Phase 5 deterministic engine. Every lever
              partitions traffic disjointly so savings never double-count.
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] px-3 py-1.5 font-mono text-xs text-[var(--text-muted)]">
            Reconciled Net Delta:{" "}
            <span className="font-semibold text-[var(--text-primary)]">
              {formatSignedSavingsUsd(aggregatedLevers.totalVerifiedSavingsUsd)}
            </span>
          </div>
        </div>

        {/* Spend Comparison Visual Bars */}
        <div
          role="img"
          aria-label={`Monthly spend comparison: Baseline ${formatUsd(totalBaselineMonthlyUsd)}, Verified Optimized ${formatUsd(totalVerifiedOptimizedMonthlyUsd)}, Hypothetical Meterline ${formatUsd(illustrativeMeterline.postDiscountMonthlyUsd)}`}
          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-4"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Monthly Spend Trajectory
          </p>
          <div className="space-y-3">
            {spendBars.map((bar) => {
              const widthPct = Math.max(
                2,
                Math.min(100, (bar.amount / maxAbsoluteSpend) * 100),
              );
              return (
                <div key={bar.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {bar.label}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                        {bar.tag}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {formatUsd(bar.amount)}/mo
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[rgba(255,255,255,0.06)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${bar.barClass}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Proportional 4-Lever Savings Bar + Accessible Reconciliation Table */}
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Verified Savings Attribution by Optimization Lever
            </p>
            <div className="space-y-2.5">
              {leverRows.map((row) => {
                const barPct = Math.min(
                  100,
                  (Math.abs(row.delta) / maxLeverMagnitude) * 100,
                );
                const shareOfPositive =
                  row.delta > 0 && positiveSavingsDenominator > 0
                    ? (row.delta / positiveSavingsDenominator) * 100
                    : 0;
                const isNegative = row.delta < 0;

                return (
                  <div
                    key={row.id}
                    className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--text-primary)]">
                        {row.label}
                      </span>
                      <div className="flex items-center gap-3 font-mono">
                        {isNegative ? (
                          <span className="text-[var(--accent-cherry)]">
                            Quality upgrade cost increase
                          </span>
                        ) : (
                          <span className="text-[var(--text-ash)]">
                            {formatPercent(shareOfPositive)} of gross savings
                          </span>
                        )}
                        <span
                          className={`font-semibold ${
                            isNegative
                              ? "text-[var(--accent-cherry)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {formatSignedSavingsUsd(row.delta)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[rgba(255,255,255,0.06)]">
                      <div
                        className={`h-full rounded-full ${
                          isNegative
                            ? "border border-[var(--accent-cherry)] bg-[var(--accent-cherry-glow)]"
                            : row.barColor
                        }`}
                        style={{
                          width: `${row.delta === 0 ? 0 : Math.max(2, barPct)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[var(--text-ash)]">
                      {row.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Exact Accounting Table */}
          <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                Monthly cost optimization accounting reconciliation
              </caption>
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-deep)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">
                    Accounting Line
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">
                    Monthly USD
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                <tr>
                  <td className="px-3.5 py-2 text-[var(--text-muted)]">
                    Baseline Current Monthly Spend
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono text-[var(--text-primary)]">
                    {formatUsd(totalBaselineMonthlyUsd)}
                  </td>
                </tr>
                {leverRows.map((row) => (
                  <tr key={`${row.id}-row`}>
                    <td className="px-3.5 py-2 text-[var(--text-muted)]">
                      Less: {row.label}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono text-[var(--text-primary)]">
                      {formatSignedSavingsUsd(row.delta)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[var(--bg-deep)] font-semibold">
                  <td className="px-3.5 py-2.5 text-[var(--text-primary)]">
                    Net Verified Savings (Baseline &minus; Optimized)
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[var(--text-primary)]">
                    {formatSignedSavingsUsd(totalVerifiedMonthlySavingsUsd)}
                  </td>
                </tr>
                <tr className="bg-[var(--bg-deep)] font-semibold">
                  <td className="px-3.5 py-2.5 text-[var(--text-primary)]">
                    Verified Optimized Monthly Spend
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono text-[var(--accent-cherry)]">
                    {formatUsd(totalVerifiedOptimizedMonthlyUsd)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
