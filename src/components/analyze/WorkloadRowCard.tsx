"use client";

import { AlertTriangle, Copy, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  getDefaultModelForProvider,
  QUALITY_BAND_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/workload/catalogOptions";
import type { ProviderId, TaskType } from "@/lib/types/catalog";
import type { QualityBand } from "@/lib/types/database";
import type {
  CatalogProviderOption,
  WorkloadItem,
} from "@/lib/types/workload";

export type WorkloadFieldErrors = Partial<Record<keyof WorkloadItem, string>>;

interface WorkloadRowCardProps {
  item: WorkloadItem;
  index: number;
  totalRows: number;
  providerOptions: CatalogProviderOption[];
  errors?: WorkloadFieldErrors;
  onChange: (id: string, updated: WorkloadItem) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}

function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString("en-US");
}

function formatPercentInteger(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function parseSafeNumberInput(rawValue: string): number {
  if (rawValue.trim() === "") return 0;
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function WorkloadRowCard({
  item,
  index,
  totalRows,
  providerOptions,
  errors = {},
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadRowCardProps) {
  const selectedProvider =
    providerOptions.find((provider) => provider.id === item.provider) ??
    providerOptions[0];

  const selectedModel = selectedProvider?.models.find(
    (model) => model.id === item.modelId,
  );

  const selectedTaskOption = TASK_TYPE_OPTIONS.find(
    (option) => option.value === item.taskType,
  );

  const prefixTokensPerMonth = Math.round(
    Math.max(0, item.monthlyRequests) *
      Math.max(0, item.avgInputTokensPerRequest) *
      (Math.min(100, Math.max(0, item.repeatedPrefixPercent)) / 100),
  );

  const batchRequestsPerMonth = Math.round(
    Math.max(0, item.monthlyRequests) *
      (Math.min(100, Math.max(0, item.batchEligiblePercent)) / 100),
  );

  const exceedsContextWindow =
    selectedModel?.contextWindowTokens !== null &&
    selectedModel?.contextWindowTokens !== undefined &&
    item.avgInputTokensPerRequest > selectedModel.contextWindowTokens;

  const updateField = <K extends keyof WorkloadItem>(
    field: K,
    value: WorkloadItem[K],
  ) => {
    onChange(item.id, {
      ...item,
      [field]: value,
    });
  };

  const handleProviderChange = (nextProviderId: ProviderId) => {
    const fallbackModel = getDefaultModelForProvider(nextProviderId);
    onChange(item.id, {
      ...item,
      provider: nextProviderId,
      modelId: fallbackModel ? fallbackModel.id : "",
    });
  };

  const fieldBaseClass =
    "focus-ring w-full rounded-[var(--radius-md)] border bg-[var(--bg-deep)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-ash)] transition-colors";

  const fieldBorderClass = (hasError: boolean) =>
    hasError
      ? "border-[var(--accent-cherry)]"
      : "border-[var(--border-smoke)] hover:border-[var(--border-strong)]";

  return (
    <article
      aria-label={`Workload ${index + 1}: ${item.name || "Untitled"}`}
      className="surface-card relative overflow-hidden p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry-border)] to-transparent"
      />

      <div className="space-y-5">
        {/* Header Row: Index + Workload Label + Duplicate/Remove */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-1 items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] font-mono text-xs font-semibold text-[var(--text-primary)]"
            >
              {String(index + 1).padStart(2, "0")}
            </span>

            <div className="flex-1 space-y-1">
              <label
                htmlFor={`${item.id}-name`}
                className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                Workload Name
              </label>
              <input
                id={`${item.id}-name`}
                type="text"
                maxLength={80}
                value={item.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g., Support Ticket Classification"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${item.id}-name-err` : undefined}
                className={`${fieldBaseClass} ${fieldBorderClass(Boolean(errors.name))}`}
              />
              {errors.name && (
                <p
                  id={`${item.id}-name-err`}
                  role="alert"
                  className="text-xs text-[var(--accent-cherry)]"
                >
                  {errors.name}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onDuplicate(item.id)}
              aria-label={`Duplicate workload ${index + 1}`}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplicate</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={totalRows <= 1}
              onClick={() => onRemove(item.id)}
              aria-label={`Remove workload ${index + 1}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Remove</span>
            </Button>
          </div>
        </div>

        {/* Provider + Model Selection */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-provider`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Current Provider
            </label>
            <select
              id={`${item.id}-provider`}
              value={item.provider}
              onChange={(e) =>
                handleProviderChange(e.target.value as ProviderId)
              }
              aria-invalid={Boolean(errors.provider)}
              className={`${fieldBaseClass} ${fieldBorderClass(Boolean(errors.provider))}`}
            >
              {providerOptions.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.displayName}
                  {provider.isThirdPartyHost ? " (Hosted Open-Weight)" : ""}
                </option>
              ))}
            </select>
            {errors.provider && (
              <p role="alert" className="text-xs text-[var(--accent-cherry)]">
                {errors.provider}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-model`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Current Model
            </label>
            <select
              id={`${item.id}-model`}
              value={item.modelId}
              onChange={(e) => updateField("modelId", e.target.value)}
              aria-invalid={Boolean(errors.modelId)}
              aria-describedby={
                errors.modelId ? `${item.id}-model-err` : undefined
              }
              className={`${fieldBaseClass} ${fieldBorderClass(Boolean(errors.modelId))}`}
            >
              {selectedProvider?.models.map((model) => {
                const statusSuffix = !model.standardPricingVerified
                  ? " (Pricing unverified — excluded)"
                  : model.lifecycle === "preview"
                    ? " [Preview]"
                    : model.lifecycle === "deprecated"
                      ? " [Deprecated baseline]"
                      : "";

                return (
                  <option
                    key={model.id}
                    value={model.id}
                    disabled={!model.standardPricingVerified}
                  >
                    {model.displayName} ({model.apiModelId}){statusSuffix}
                  </option>
                );
              })}
            </select>
            {errors.modelId && (
              <p
                id={`${item.id}-model-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.modelId}
              </p>
            )}
          </div>
        </div>

        {/* Catalog Metadata Bar (Metadata Only — No Dollar/Savings Output) */}
        {selectedModel && (
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] px-3.5 py-2.5 text-xs">
            <Badge variant="subtle" className="font-mono">
              <span>API ID: {selectedModel.apiModelId}</span>
            </Badge>
            <Badge variant="subtle" className="font-mono">
              <span>
                Ctx:{" "}
                {selectedModel.contextWindowTokens
                  ? `${formatCompactCount(selectedModel.contextWindowTokens)}`
                  : "Unverified"}
              </span>
            </Badge>
            {selectedModel.lifecycle === "preview" && (
              <Badge variant="cherry">
                <span>Preview Lifecycle</span>
              </Badge>
            )}
            {selectedModel.lifecycle === "deprecated" && (
              <Badge variant="cherry">
                <span>Deprecated Baseline Only</span>
              </Badge>
            )}
            <Badge variant="smoke">
              <span>
                Cache:{" "}
                {selectedModel.cacheState === "verified" &&
                selectedModel.cacheSupported === "supported"
                  ? "Verified"
                  : selectedModel.cacheSupported === "unsupported"
                    ? "Unsupported"
                    : "Unverified"}
              </span>
            </Badge>
            <Badge variant="smoke">
              <span>
                24h Batch:{" "}
                {selectedModel.batchState === "verified" &&
                selectedModel.batchSupported === "supported"
                  ? selectedModel.batchDiscountFraction === 0
                    ? "0% discount (Standard rate)"
                    : `Verified (${Math.round((selectedModel.batchDiscountFraction ?? 0) * 100)}% documented)`
                  : selectedModel.batchSupported === "unsupported"
                    ? "Unsupported"
                    : "Unverified"}
              </span>
            </Badge>
          </div>
        )}

        {exceedsContextWindow && selectedModel?.contextWindowTokens && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
              aria-hidden="true"
            />
            <span>
              Average input size (
              <span className="font-mono">
                {item.avgInputTokensPerRequest.toLocaleString("en-US")}
              </span>{" "}
              tokens) exceeds {selectedModel.displayName}&apos;s documented{" "}
              <span className="font-mono">
                {selectedModel.contextWindowTokens.toLocaleString("en-US")}
              </span>
              -token context window.
            </span>
          </div>
        )}

        {/* Volume & Token Metrics */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-monthly-requests`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Monthly Requests
            </label>
            <input
              id={`${item.id}-monthly-requests`}
              type="number"
              min={1}
              step={1000}
              value={item.monthlyRequests || ""}
              onChange={(e) =>
                updateField(
                  "monthlyRequests",
                  parseSafeNumberInput(e.target.value),
                )
              }
              aria-invalid={Boolean(errors.monthlyRequests)}
              aria-describedby={
                errors.monthlyRequests ? `${item.id}-reqs-err` : undefined
              }
              className={`${fieldBaseClass} font-mono ${fieldBorderClass(Boolean(errors.monthlyRequests))}`}
            />
            <p className="font-mono text-[11px] text-[var(--text-ash)]">
              {formatCompactCount(item.monthlyRequests)} requests/mo
            </p>
            {errors.monthlyRequests && (
              <p
                id={`${item.id}-reqs-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.monthlyRequests}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-input-tokens`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Avg Input Tokens / Req
            </label>
            <input
              id={`${item.id}-input-tokens`}
              type="number"
              min={1}
              step={50}
              value={item.avgInputTokensPerRequest || ""}
              onChange={(e) =>
                updateField(
                  "avgInputTokensPerRequest",
                  parseSafeNumberInput(e.target.value),
                )
              }
              aria-invalid={Boolean(errors.avgInputTokensPerRequest)}
              aria-describedby={
                errors.avgInputTokensPerRequest
                  ? `${item.id}-in-err`
                  : undefined
              }
              className={`${fieldBaseClass} font-mono ${fieldBorderClass(Boolean(errors.avgInputTokensPerRequest))}`}
            />
            <p className="font-mono text-[11px] text-[var(--text-ash)]">
              {formatCompactCount(
                Math.max(0, item.monthlyRequests) *
                  Math.max(0, item.avgInputTokensPerRequest),
              )}{" "}
              input tokens/mo
            </p>
            {errors.avgInputTokensPerRequest && (
              <p
                id={`${item.id}-in-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.avgInputTokensPerRequest}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-output-tokens`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Avg Output Tokens / Req
            </label>
            <input
              id={`${item.id}-output-tokens`}
              type="number"
              min={1}
              step={25}
              value={item.avgOutputTokensPerRequest || ""}
              onChange={(e) =>
                updateField(
                  "avgOutputTokensPerRequest",
                  parseSafeNumberInput(e.target.value),
                )
              }
              aria-invalid={Boolean(errors.avgOutputTokensPerRequest)}
              aria-describedby={
                errors.avgOutputTokensPerRequest
                  ? `${item.id}-out-err`
                  : undefined
              }
              className={`${fieldBaseClass} font-mono ${fieldBorderClass(Boolean(errors.avgOutputTokensPerRequest))}`}
            />
            <p className="font-mono text-[11px] text-[var(--text-ash)]">
              {formatCompactCount(
                Math.max(0, item.monthlyRequests) *
                  Math.max(0, item.avgOutputTokensPerRequest),
              )}{" "}
              output tokens/mo
            </p>
            {errors.avgOutputTokensPerRequest && (
              <p
                id={`${item.id}-out-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.avgOutputTokensPerRequest}
              </p>
            )}
          </div>
        </div>

        {/* Task Category + Quality Floor Selector */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor={`${item.id}-task`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Task Category
            </label>
            <select
              id={`${item.id}-task`}
              value={item.taskType}
              onChange={(e) =>
                updateField("taskType", e.target.value as TaskType)
              }
              className={`${fieldBaseClass} ${fieldBorderClass(Boolean(errors.taskType))}`}
            >
              {TASK_TYPE_OPTIONS.map((task) => (
                <option key={task.value} value={task.value}>
                  {task.label}
                </option>
              ))}
            </select>
            {selectedTaskOption && (
              <p className="text-xs text-[var(--text-ash)]">
                {selectedTaskOption.description}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span
              id={`${item.id}-quality-label`}
              className="block text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
            >
              Required Minimum Quality Band
            </span>
            <div
              role="radiogroup"
              aria-labelledby={`${item.id}-quality-label`}
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {QUALITY_BAND_OPTIONS.map((band) => {
                const isSelected = item.requiredQualityBand === band.value;
                return (
                  <button
                    key={band.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() =>
                      updateField(
                        "requiredQualityBand",
                        band.value as QualityBand,
                      )
                    }
                    className={`focus-ring cursor-pointer rounded-[var(--radius-md)] border px-3 py-2 text-xs font-semibold transition-all ${
                      isSelected
                        ? "border-[var(--accent-cherry)] bg-[var(--accent-cherry-glow)] text-[var(--text-primary)] shadow-[0_0_20px_-6px_var(--accent-cherry-glow)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-deep)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {band.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-ash)]">
              {
                QUALITY_BAND_OPTIONS.find(
                  (band) => band.value === item.requiredQualityBand,
                )?.shortNote
              }
            </p>
          </div>
        </div>

        {/* Repeated Prefix Share & 24h Batch Eligibility */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`${item.id}-prefix`}
                className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                Repeated-Prefix Input Share (%)
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {formatPercentInteger(item.repeatedPrefixPercent)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id={`${item.id}-prefix-range`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.min(100, Math.max(0, item.repeatedPrefixPercent))}
                onChange={(e) =>
                  updateField("repeatedPrefixPercent", Number(e.target.value))
                }
                aria-label="Repeated prefix input share slider"
                className="h-1.5 flex-1 cursor-pointer accent-[var(--accent-cherry)]"
              />
              <input
                id={`${item.id}-prefix`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={item.repeatedPrefixPercent}
                onChange={(e) =>
                  updateField(
                    "repeatedPrefixPercent",
                    parseSafeNumberInput(e.target.value),
                  )
                }
                aria-invalid={Boolean(errors.repeatedPrefixPercent)}
                aria-describedby={
                  errors.repeatedPrefixPercent
                    ? `${item.id}-prefix-err`
                    : undefined
                }
                className={`focus-ring w-20 rounded-[var(--radius-sm)] border bg-[var(--surface-card)] px-2.5 py-1.5 text-right font-mono text-xs text-[var(--text-primary)] ${fieldBorderClass(Boolean(errors.repeatedPrefixPercent))}`}
              />
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--text-ash)]">
              <span className="font-mono text-[var(--text-muted)]">
                {formatCompactCount(prefixTokensPerMonth)} tokens/mo
              </span>{" "}
              from repeated system prompts or shared context (cache eligibility
              input, not a guaranteed cache-hit rate).
            </p>
            {errors.repeatedPrefixPercent && (
              <p
                id={`${item.id}-prefix-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.repeatedPrefixPercent}
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`${item.id}-batch`}
                className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]"
              >
                24-Hour Batch Eligible (%)
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {formatPercentInteger(item.batchEligiblePercent)}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id={`${item.id}-batch-range`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.min(100, Math.max(0, item.batchEligiblePercent))}
                onChange={(e) =>
                  updateField("batchEligiblePercent", Number(e.target.value))
                }
                aria-label="24-hour batch eligible share slider"
                className="h-1.5 flex-1 cursor-pointer accent-[var(--accent-cherry)]"
              />
              <input
                id={`${item.id}-batch`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={item.batchEligiblePercent}
                onChange={(e) =>
                  updateField(
                    "batchEligiblePercent",
                    parseSafeNumberInput(e.target.value),
                  )
                }
                aria-invalid={Boolean(errors.batchEligiblePercent)}
                aria-describedby={
                  errors.batchEligiblePercent
                    ? `${item.id}-batch-err`
                    : undefined
                }
                className={`focus-ring w-20 rounded-[var(--radius-sm)] border bg-[var(--surface-card)] px-2.5 py-1.5 text-right font-mono text-xs text-[var(--text-primary)] ${fieldBorderClass(Boolean(errors.batchEligiblePercent))}`}
              />
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--text-ash)]">
              <span className="font-mono text-[var(--text-muted)]">
                {formatCompactCount(batchRequestsPerMonth)} requests/mo
              </span>{" "}
              able to tolerate asynchronous 24-hour batch turnaround.
            </p>
            {errors.batchEligiblePercent && (
              <p
                id={`${item.id}-batch-err`}
                role="alert"
                className="text-xs text-[var(--accent-cherry)]"
              >
                {errors.batchEligiblePercent}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
