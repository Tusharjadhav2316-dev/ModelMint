"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Database,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AiWorkloadIntake } from "@/components/analyze/AiWorkloadIntake";
import {
  ResultsDashboard,
  type AssumptionControlState,
} from "@/components/analyze/ResultsDashboard";
import {
  WorkloadRowCard,
  type WorkloadFieldErrors,
} from "@/components/analyze/WorkloadRowCard";
import { CATALOG_CHECKED_DATE } from "@/lib/catalog";
import { evaluatePortfolio } from "@/lib/engine";
import { getCatalogProviderOptions } from "@/lib/workload/catalogOptions";
import {
  clearWorkloadsStorage,
  loadWorkloadsFromStorage,
  saveWorkloadsToStorage,
} from "@/lib/workload/storage";
import {
  computeWorkloadVolumeSummary,
  createDefaultWorkloadItem,
  MAX_WORKLOAD_ROWS,
  SAMPLE_WORKLOAD_PORTFOLIO,
  WorkloadPortfolioSchema,
} from "@/lib/workload/validation";
import type { PortfolioCostAnalysis } from "@/lib/types/engine";
import type { WorkloadItem } from "@/lib/types/workload";

function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString("en-US");
}

function makeUniqueRowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `wl-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function WorkloadAnalyzer() {
  const providerOptions = useMemo(() => getCatalogProviderOptions(), []);
  const [workloads, setWorkloads] = useState<WorkloadItem[]>(() => [
    createDefaultWorkloadItem(1, "workload-1"),
  ]);
  const [rowErrors, setRowErrors] = useState<Record<string, WorkloadFieldErrors>>({});
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"edit" | "results">("edit");
  const [analysisResult, setAnalysisResult] =
    useState<PortfolioCostAnalysis | null>(null);
  const [assumptions, setAssumptions] = useState<AssumptionControlState>({
    evaluationDate: CATALOG_CHECKED_DATE,
    routingEnabled: true,
    easyTrafficPercent: 60,
    cacheWarmHitPercent: 85,
    preferredWriteTtl: "5m",
  });
  const [ttlExplicitlyModified, setTtlExplicitlyModified] = useState(false);
  const [hasUnappliedAssumptionChanges, setHasUnappliedAssumptionChanges] =
    useState(false);
  const [storageStatus, setStorageStatus] = useState<
    "default" | "restored" | "invalid" | "unavailable" | "cleared"
  >("default");
  const hasHydratedRef = useRef(false);

  // Hydrate saved draft cleanly on mount without triggering SSR mismatch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = loadWorkloadsFromStorage();
      if (result.status === "loaded") {
        setWorkloads(result.draft.workloads);
        setStorageStatus("restored");
      } else if (result.status === "invalid") {
        setStorageStatus("invalid");
      } else if (result.status === "unavailable") {
        setStorageStatus("unavailable");
      }
      hasHydratedRef.current = true;
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Sync valid drafts to external browser localStorage post-hydration
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    saveWorkloadsToStorage(workloads);
  }, [workloads]);

  const storageNote = useMemo(() => {
    if (storageStatus === "unavailable") {
      return "Browser local storage is unavailable in this session.";
    }
    if (storageStatus === "invalid") {
      return "Previous browser draft was invalid and reset to a clean starter workload.";
    }
    if (storageStatus === "cleared") {
      return "Cleared saved browser draft and reset starter workload.";
    }
    if (storageStatus === "restored") {
      return `Restored ${workloads.length} saved workload${workloads.length === 1 ? "" : "s"} from browser storage.`;
    }
    return WorkloadPortfolioSchema.safeParse(workloads).success
      ? `Saved ${workloads.length} workload${workloads.length === 1 ? "" : "s"} locally in browser.`
      : "Complete valid inputs to update your saved browser draft.";
  }, [storageStatus, workloads]);

  const summary = useMemo(
    () => computeWorkloadVolumeSummary(workloads),
    [workloads],
  );

  const handleRowChange = (id: string, updated: WorkloadItem) => {
    setWorkloads((prev) =>
      prev.map((item) => (item.id === id ? updated : item)),
    );
    setRowErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPortfolioError(null);
    setHasUnappliedAssumptionChanges(analysisResult !== null);
    setStorageStatus("default");
  };

  const handleAddRow = () => {
    if (workloads.length >= MAX_WORKLOAD_ROWS) return;
    const nextItem = createDefaultWorkloadItem(
      workloads.length + 1,
      makeUniqueRowId(),
    );
    setWorkloads((prev) => [...prev, nextItem]);
    setPortfolioError(null);
    setHasUnappliedAssumptionChanges(analysisResult !== null);
    setStorageStatus("default");
  };

  const handleDuplicateRow = (id: string) => {
    if (workloads.length >= MAX_WORKLOAD_ROWS) return;
    const source = workloads.find((item) => item.id === id);
    if (!source) return;
    const copy: WorkloadItem = {
      ...source,
      id: makeUniqueRowId(),
      name: `${source.name} (Copy)`.slice(0, 80),
    };
    setWorkloads((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setHasUnappliedAssumptionChanges(analysisResult !== null);
    setStorageStatus("default");
  };

  const handleRemoveRow = (id: string) => {
    if (workloads.length <= 1) return;
    setWorkloads((prev) => prev.filter((item) => item.id !== id));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPortfolioError(null);
    setHasUnappliedAssumptionChanges(analysisResult !== null);
    setStorageStatus("default");
  };

  const handleLoadSamples = () => {
    const sampleCopies = SAMPLE_WORKLOAD_PORTFOLIO.map((sample) => ({
      ...sample,
      id: makeUniqueRowId(),
    }));
    setWorkloads(sampleCopies);
    setRowErrors({});
    setPortfolioError(null);
    setAnalysisResult(null);
    setViewMode("edit");
    setHasUnappliedAssumptionChanges(false);
    setStorageStatus("default");
  };

  const handleReset = () => {
    clearWorkloadsStorage();
    setWorkloads([createDefaultWorkloadItem(1, "workload-1")]);
    setRowErrors({});
    setPortfolioError(null);
    setAnalysisResult(null);
    setViewMode("edit");
    setHasUnappliedAssumptionChanges(false);
    setStorageStatus("cleared");
  };

  const handleApplyAiWorkloads = (
    incoming: WorkloadItem[],
    mode: "replace" | "append",
  ) => {
    const cloned = incoming.map((item) => ({
      ...item,
      id: makeUniqueRowId(),
    }));
    setWorkloads((prev) =>
      mode === "append"
        ? [...prev, ...cloned].slice(0, MAX_WORKLOAD_ROWS)
        : cloned.slice(0, MAX_WORKLOAD_ROWS),
    );
    setRowErrors({});
    setPortfolioError(null);
    setAnalysisResult(null);
    setViewMode("edit");
    setHasUnappliedAssumptionChanges(false);
    setStorageStatus("default");
  };

  const handleAssumptionsChange = (next: AssumptionControlState) => {
    if (next.preferredWriteTtl !== assumptions.preferredWriteTtl) {
      setTtlExplicitlyModified(true);
    }
    setAssumptions(next);
    setHasUnappliedAssumptionChanges(true);
  };

  const handleAnalyzePortfolio = () => {
    const parsed = WorkloadPortfolioSchema.safeParse(workloads);
    if (parsed.success) {
      setRowErrors({});
      setPortfolioError(null);
      saveWorkloadsToStorage(parsed.data);

      const trimmedDate = assumptions.evaluationDate.trim();
      const computed = evaluatePortfolio(parsed.data, {
        evaluationDate: trimmedDate.length > 0 ? trimmedDate : undefined,
        routingPolicy: {
          enabled: assumptions.routingEnabled,
          easyTrafficShare: assumptions.easyTrafficPercent / 100,
        },
        cachingPolicy: {
          warmHitShareOfPrefix: assumptions.cacheWarmHitPercent / 100,
          ...(ttlExplicitlyModified
            ? { preferredWriteTtl: assumptions.preferredWriteTtl }
            : {}),
        },
      });

      setAnalysisResult(computed);
      setHasUnappliedAssumptionChanges(false);
      setViewMode("results");
      return;
    }

    const nextRowErrors: Record<string, WorkloadFieldErrors> = {};
    let topLevelError: string | null = null;

    for (const issue of parsed.error.issues) {
      const rowIndex = issue.path[0];
      const fieldKey = issue.path[1];
      if (typeof rowIndex === "number" && workloads[rowIndex]) {
        const targetId = workloads[rowIndex].id;
        if (typeof fieldKey === "string") {
          nextRowErrors[targetId] = {
            ...nextRowErrors[targetId],
            [fieldKey]: issue.message,
          };
        } else {
          topLevelError = issue.message;
        }
      } else {
        topLevelError = issue.message;
      }
    }

    const errorRowCount = Object.keys(nextRowErrors).length;
    setRowErrors(nextRowErrors);
    setPortfolioError(
      topLevelError ??
        `Please review ${errorRowCount} workload row${errorRowCount === 1 ? "" : "s"} with invalid inputs before running cost analysis.`,
    );
    setAnalysisResult(null);
    setViewMode("edit");
  };

  if (viewMode === "results" && analysisResult) {
    return (
      <ResultsDashboard
        portfolio={analysisResult}
        workloads={workloads}
        preferredWriteTtlExplicit={ttlExplicitlyModified}
        assumptions={assumptions}
        hasUnappliedAssumptionChanges={hasUnappliedAssumptionChanges}
        onAssumptionsChange={handleAssumptionsChange}
        onRerunAnalysis={handleAnalyzePortfolio}
        onBackToEdit={() => setViewMode("edit")}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Workspace Header & Toolbar */}
      <section className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="cherry">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Workload Input Studio</span>
              </Badge>
              <Badge variant="subtle" className="font-mono">
                <span>6 Providers &middot; Verified Catalog</span>
              </Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Model Your LLM Workloads.
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              Define each production workflow, current model, monthly token
              traffic, minimum acceptable quality band, repeated-prefix share,
              and 24-hour batch tolerance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLoadSamples}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Load Example Portfolio</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        </div>

        {/* Honest Intake Mode Notice */}
        <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
            <Sparkles
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold text-[var(--text-primary)]">
                Structured &amp; AI-Assisted Intake Active:
              </span>{" "}
              Every model option and context limit below is sourced from
              ModelMint&apos;s verified six-provider catalog. Use optional Gemini
              extraction above or edit workload rows directly before running
              deterministic cost analysis.
            </div>
          </div>
          <Badge variant="smoke" className="shrink-0 self-start sm:self-center">
            <span>AI Intake + Deterministic Engine</span>
          </Badge>
        </div>
      </section>

      <AiWorkloadIntake
        providerOptions={providerOptions}
        existingRowCount={workloads.length}
        onApplyWorkloads={handleApplyAiWorkloads}
      />

      {/* Main Split Grid: Editable Rows + Sticky Volume Summary */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Editable Workload Rows */}
        <div className="space-y-5 lg:col-span-8">
          {workloads.map((item, idx) => (
            <WorkloadRowCard
              key={item.id}
              item={item}
              index={idx}
              totalRows={workloads.length}
              providerOptions={providerOptions}
              errors={rowErrors[item.id]}
              onChange={handleRowChange}
              onDuplicate={handleDuplicateRow}
              onRemove={handleRemoveRow}
            />
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={workloads.length >= MAX_WORKLOAD_ROWS}
              onClick={handleAddRow}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Workload Row</span>
            </Button>

            <span className="font-mono text-xs text-[var(--text-ash)]">
              {workloads.length} / {MAX_WORKLOAD_ROWS} workload rows
            </span>
          </div>
        </div>

        {/* Right Column: Sticky Volume Summary & Validation Gate (NO Savings Dollars) */}
        <aside
          aria-label="Workload portfolio volume summary"
          className="slab-3d relative overflow-hidden p-6 lg:sticky lg:top-24 lg:col-span-4"
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent"
          />

          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Portfolio Volume Summary
                </h2>
                <Badge variant="cherry" className="font-mono">
                  <span>Deterministic Engine</span>
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Aggregated request and token volume from your current inputs.
                Run deterministic analysis for verified provider comparisons.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  Workloads
                </dt>
                <dd className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                  {summary.workloadCount}
                </dd>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  Monthly Requests
                </dt>
                <dd className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                  {formatCompactCount(summary.totalMonthlyRequests)}
                </dd>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  Input Tokens / Mo
                </dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)]">
                  {formatCompactCount(summary.totalMonthlyInputTokens)}
                </dd>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  Output Tokens / Mo
                </dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[var(--text-primary)]">
                  {formatCompactCount(summary.totalMonthlyOutputTokens)}
                </dd>
              </div>

              <div className="col-span-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  Repeated-Prefix Input Volume
                </dt>
                <dd className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-base font-semibold text-[var(--text-primary)]">
                    {formatCompactCount(summary.repeatedPrefixInputTokens)}
                  </span>
                  <span className="text-[11px] text-[var(--text-ash)]">
                    cache-eligible prefix tokens/mo
                  </span>
                </dd>
              </div>

              <div className="col-span-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-ash)]">
                  24h Deferrable Requests
                </dt>
                <dd className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-base font-semibold text-[var(--text-primary)]">
                    {formatCompactCount(summary.batchEligibleRequests)}
                  </span>
                  <span className="text-[11px] text-[var(--text-ash)]">
                    requests/mo (converted from %)
                  </span>
                </dd>
              </div>
            </dl>

            {/* Explicit Evaluation Date Control */}
            <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3">
              <label
                htmlFor="editor-eval-date"
                className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                <Calendar className="h-3.5 w-3.5 text-[var(--accent-cherry)]" aria-hidden="true" />
                <span>Pricing Evaluation Date</span>
              </label>
              <input
                id="editor-eval-date"
                type="date"
                value={assumptions.evaluationDate}
                onChange={(e) =>
                  handleAssumptionsChange({
                    ...assumptions,
                    evaluationDate: e.target.value,
                  })
                }
                className="focus-ring w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--surface-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
              />
              <p className="text-[11px] leading-relaxed text-[var(--text-ash)]">
                Required for promotional date schedules (e.g., Gemini 3.8 Flash
                promo ends 2026-12-31). Clearing fails scheduled models closed.
              </p>
            </div>

            {/* Validation Status Alerts */}
            {portfolioError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--accent-cherry)] bg-[var(--accent-cherry-glow)] px-3.5 py-3 text-xs text-[var(--text-primary)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
                  aria-hidden="true"
                />
                <span>{portfolioError}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleAnalyzePortfolio}
              >
                <span>Analyze Workload</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>

              {analysisResult && !hasUnappliedAssumptionChanges && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => setViewMode("results")}
                >
                  <span>View Current Results</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-ash)]">
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{storageNote}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
