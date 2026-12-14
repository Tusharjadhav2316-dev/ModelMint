"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  getDefaultModelForProvider,
  QUALITY_BAND_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/workload/catalogOptions";
import { MAX_WORKLOAD_ROWS } from "@/lib/workload/validation";
import type {
  ExtractedWorkloadDraft,
  FieldProvenance,
  WorkloadParseErrorResponse,
  WorkloadParseSuccessResponse,
} from "@/lib/types/ai";
import type { ProviderId, TaskType } from "@/lib/types/catalog";
import type { QualityBand } from "@/lib/types/database";
import type {
  CatalogProviderOption,
  WorkloadItem,
} from "@/lib/types/workload";

const MAX_DESCRIPTION_CHARS = 4_000;

const SAMPLE_ENGLISH_DESCRIPTION =
  "I run a customer support chatbot on OpenAI GPT-6.3 Astra with 100,000 requests per month. Each request uses around 2,000 input tokens and 500 output tokens. It mostly handles simple support questions, but some requests need complex reasoning. Around 60% of my prompts share the same system instructions, and requests are live so they cannot wait 24 hours.";

interface AiWorkloadIntakeProps {
  providerOptions: CatalogProviderOption[];
  existingRowCount: number;
  onApplyWorkloads: (workloads: WorkloadItem[], mode: "replace" | "append") => void;
}

const PROVENANCE_LABELS: Record<FieldProvenance, string> = {
  explicit: "Explicit",
  inferred: "Inferred",
  defaulted: "Defaulted",
};

const PROVENANCE_STYLES: Record<FieldProvenance, string> = {
  explicit:
    "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
  inferred:
    "border-amber-400/40 bg-amber-400/10 text-amber-200",
  defaulted:
    "border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] text-[var(--text-primary)]",
};

function ProvenanceTag({ status }: { status: FieldProvenance }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide ${PROVENANCE_STYLES[status]}`}
    >
      {PROVENANCE_LABELS[status]}
    </span>
  );
}

function parseSafeInt(value: string, fallback: number): number {
  if (value.trim() === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
}

export function AiWorkloadIntake({
  providerOptions,
  existingRowCount,
  onApplyWorkloads,
}: AiWorkloadIntakeProps) {
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState<WorkloadParseErrorResponse | null>(
    null,
  );
  const [drafts, setDrafts] = useState<ExtractedWorkloadDraft[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [applyMode, setApplyMode] = useState<"replace" | "append">("replace");
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  const trimmedLength = description.trim().length;
  const canAppend = existingRowCount + (drafts?.length ?? 0) <= MAX_WORKLOAD_ROWS;

  const handleExtract = async () => {
    const trimmed = description.trim();
    if (!trimmed) {
      setErrorState({
        ok: false,
        code: "INVALID_REQUEST",
        error: "Describe at least one workload before extracting.",
        retryable: false,
      });
      return;
    }

    if (trimmed.length > MAX_DESCRIPTION_CHARS) {
      setErrorState({
        ok: false,
        code: "INPUT_TOO_LONG",
        error: `Description must be ${MAX_DESCRIPTION_CHARS.toLocaleString()} characters or fewer.`,
        retryable: false,
      });
      return;
    }

    setIsLoading(true);
    setErrorState(null);
    setAppliedMessage(null);

    try {
      const response = await fetch("/api/workload/parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as
        | WorkloadParseSuccessResponse
        | WorkloadParseErrorResponse;

      if (!response.ok || !payload.ok) {
        const errorPayload: WorkloadParseErrorResponse = !payload.ok
          ? payload
          : {
              ok: false,
              code: "GEMINI_UPSTREAM_ERROR",
              error: `AI extraction failed with HTTP ${response.status}. Use manual entry below or retry.`,
              retryable: true,
            };
        setErrorState(errorPayload);
        setDrafts(null);
        return;
      }

      setDrafts(payload.drafts);
      setWarnings(payload.warnings);
      setModelUsed(payload.modelUsed);
      setApplyMode("replace");
    } catch {
      setErrorState({
        ok: false,
        code: "GEMINI_UPSTREAM_ERROR",
        error:
          "Network error while contacting AI workload extraction. You can retry or continue with manual entry below.",
        retryable: true,
      });
      setDrafts(null);
    } finally {
      setIsLoading(false);
    }
  };

  const updateDraftField = <K extends keyof WorkloadItem>(
    index: number,
    field: K,
    value: WorkloadItem[K],
  ) => {
    setDrafts((prev) => {
      if (!prev) return prev;
      return prev.map((draft, idx) => {
        if (idx !== index) return draft;
        const nextWorkload: WorkloadItem = {
          ...draft.workload,
          [field]: value,
        };
        if (field === "provider") {
          const nextModel = getDefaultModelForProvider(value as ProviderId);
          if (nextModel) {
            nextWorkload.modelId = nextModel.id;
          }
        }
        return {
          ...draft,
          workload: nextWorkload,
          provenance: {
            ...draft.provenance,
            ...(field !== "id" ? { [field]: "explicit" as FieldProvenance } : {}),
            ...(field === "provider"
              ? { modelId: "explicit" as FieldProvenance }
              : {}),
          },
        };
      });
    });
  };

  const handleConfirmApply = () => {
    if (!drafts || drafts.length === 0) return;
    const modeToUse =
      applyMode === "append" && !canAppend ? "replace" : applyMode;
    const count = drafts.length;
    onApplyWorkloads(
      drafts.map((d) => d.workload),
      modeToUse,
    );
    setDrafts(null);
    setWarnings([]);
    setModelUsed(null);
    setAppliedMessage(
      `Applied ${count} extracted workload row${count === 1 ? "" : "s"} (${modeToUse === "append" ? "appended to editor" : "replaced editor draft"}).`,
    );
  };

  return (
    <section
      aria-label="Describe your AI workload with Gemini"
      className="slab-3d relative overflow-hidden p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent"
      />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="cherry">
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>AI Workload Intake</span>
              </Badge>
              <Badge variant="subtle" className="font-mono text-[11px]">
                <span>Gemini Structured Extraction &middot; Optional</span>
              </Badge>
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Describe your AI workload
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)]">
              Paste a plain-English summary of one or more LLM workflows. Gemini
              extracts structured fields with Explicit, Inferred, or Defaulted
              tags for your review before deterministic pricing runs.
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDescription(SAMPLE_ENGLISH_DESCRIPTION);
              setErrorState(null);
              setAppliedMessage(null);
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try Example Description</span>
          </Button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="ai-workload-description"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Plain-English workload description
            </label>
            <span className="font-mono text-xs text-[var(--text-ash)]">
              {description.length.toLocaleString()} /{" "}
              {MAX_DESCRIPTION_CHARS.toLocaleString()}
            </span>
          </div>

          <textarea
            id="ai-workload-description"
            rows={4}
            maxLength={MAX_DESCRIPTION_CHARS}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              if (errorState) setErrorState(null);
            }}
            placeholder="Example: We handle 250,000 customer support chats/month on OpenAI GPT-6.3 Astra (~1,800 input tokens, ~400 output tokens), with 65% repeated system instructions and no batch tolerance..."
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[var(--bg-jet)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-ash)] focus:border-[var(--accent-cherry)] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-[var(--text-ash)]">
              AI extracts workload parameters only. Costs and recommendations are
              never generated by Gemini.
            </span>

            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isLoading || trimmedLength === 0}
              onClick={handleExtract}
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Extracting Workloads...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Extract Workloads</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {errorState && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cherry)]"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  AI Extraction Notice ({errorState.code})
                </p>
                <p className="text-[var(--text-secondary)]">
                  {errorState.error}
                </p>
              </div>
            </div>

            {errorState.retryable && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleExtract}
                disabled={isLoading}
                className="shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </Button>
            )}
          </div>
        )}

        {appliedMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[var(--radius-md)] border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{appliedMessage}</span>
          </div>
        )}

        {drafts && drafts.length > 0 && (
          <div
            aria-label="Review extracted workloads"
            className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-elevated)] bg-[var(--bg-deep)] p-4 sm:p-5"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Review Extracted Workloads ({drafts.length})
                  </h3>
                  {modelUsed && (
                    <Badge variant="subtle" className="font-mono text-[10px]">
                      <span>Parser: {modelUsed}</span>
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Verify values marked <strong className="text-amber-200">Inferred</strong>{" "}
                  or <strong className="text-[var(--text-primary)]">Defaulted</strong>{" "}
                  before applying them to your editable workload table.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDrafts(null)}
                aria-label="Discard extracted drafts"
                className="inline-flex items-center gap-1 self-start rounded-[var(--radius-sm)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Discard</span>
              </button>
            </div>

            {warnings.length > 0 && (
              <div className="rounded-[var(--radius-md)] border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-100">
                <ul className="list-disc space-y-1 pl-4">
                  {warnings.map((warning, idx) => (
                    <li key={idx}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-4">
              {drafts.map((draft, index) => {
                const selectedProvider =
                  providerOptions.find(
                    (opt) => opt.id === draft.workload.provider,
                  ) ?? providerOptions[0];
                const selectableModels =
                  selectedProvider?.models.filter(
                    (m) => m.standardPricingVerified,
                  ) ?? [];

                return (
                  <div
                    key={draft.workload.id}
                    className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[var(--bg-jet)] p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-name-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Workload Name
                          </label>
                          <ProvenanceTag status={draft.provenance.name} />
                        </div>
                        <input
                          id={`draft-name-${index}`}
                          type="text"
                          value={draft.workload.name}
                          onChange={(e) =>
                            updateDraftField(index, "name", e.target.value)
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-provider-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Provider
                          </label>
                          <ProvenanceTag status={draft.provenance.provider} />
                        </div>
                        <select
                          id={`draft-provider-${index}`}
                          value={draft.workload.provider}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "provider",
                              e.target.value as ProviderId,
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          {providerOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.displayName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-model-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Model
                          </label>
                          <ProvenanceTag status={draft.provenance.modelId} />
                        </div>
                        <select
                          id={`draft-model-${index}`}
                          value={draft.workload.modelId}
                          onChange={(e) =>
                            updateDraftField(index, "modelId", e.target.value)
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          {selectableModels.map((model) => (
                            <option key={model.id} value={model.id}>
                              {model.displayName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-requests-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Monthly Requests
                          </label>
                          <ProvenanceTag
                            status={draft.provenance.monthlyRequests}
                          />
                        </div>
                        <input
                          id={`draft-requests-${index}`}
                          type="number"
                          min={1}
                          value={draft.workload.monthlyRequests || ""}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "monthlyRequests",
                              parseSafeInt(
                                e.target.value,
                                draft.workload.monthlyRequests,
                              ),
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-input-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Avg Input Tokens
                          </label>
                          <ProvenanceTag
                            status={draft.provenance.avgInputTokensPerRequest}
                          />
                        </div>
                        <input
                          id={`draft-input-${index}`}
                          type="number"
                          min={1}
                          value={draft.workload.avgInputTokensPerRequest || ""}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "avgInputTokensPerRequest",
                              parseSafeInt(
                                e.target.value,
                                draft.workload.avgInputTokensPerRequest,
                              ),
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-output-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Avg Output Tokens
                          </label>
                          <ProvenanceTag
                            status={draft.provenance.avgOutputTokensPerRequest}
                          />
                        </div>
                        <input
                          id={`draft-output-${index}`}
                          type="number"
                          min={1}
                          value={draft.workload.avgOutputTokensPerRequest || ""}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "avgOutputTokensPerRequest",
                              parseSafeInt(
                                e.target.value,
                                draft.workload.avgOutputTokensPerRequest,
                              ),
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-task-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Task Type
                          </label>
                          <ProvenanceTag status={draft.provenance.taskType} />
                        </div>
                        <select
                          id={`draft-task-${index}`}
                          value={draft.workload.taskType}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "taskType",
                              e.target.value as TaskType,
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          {TASK_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`draft-quality-${index}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Quality Floor
                          </label>
                          <ProvenanceTag
                            status={draft.provenance.requiredQualityBand}
                          />
                        </div>
                        <select
                          id={`draft-quality-${index}`}
                          value={draft.workload.requiredQualityBand}
                          onChange={(e) =>
                            updateDraftField(
                              index,
                              "requiredQualityBand",
                              e.target.value as QualityBand,
                            )
                          }
                          className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          {QUALITY_BAND_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <label
                              htmlFor={`draft-prefix-${index}`}
                              className="text-[11px] font-medium text-[var(--text-muted)]"
                            >
                              Prefix %
                            </label>
                            <ProvenanceTag
                              status={draft.provenance.repeatedPrefixPercent}
                            />
                          </div>
                          <input
                            id={`draft-prefix-${index}`}
                            type="number"
                            min={0}
                            max={100}
                            value={draft.workload.repeatedPrefixPercent}
                            onChange={(e) =>
                              updateDraftField(
                                index,
                                "repeatedPrefixPercent",
                                Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    parseSafeInt(
                                      e.target.value,
                                      draft.workload.repeatedPrefixPercent,
                                    ),
                                  ),
                                ),
                              )
                            }
                            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <label
                              htmlFor={`draft-batch-${index}`}
                              className="text-[11px] font-medium text-[var(--text-muted)]"
                            >
                              Batch 24h %
                            </label>
                            <ProvenanceTag
                              status={draft.provenance.batchEligiblePercent}
                            />
                          </div>
                          <input
                            id={`draft-batch-${index}`}
                            type="number"
                            min={0}
                            max={100}
                            value={draft.workload.batchEligiblePercent}
                            onChange={(e) =>
                              updateDraftField(
                                index,
                                "batchEligiblePercent",
                                Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    parseSafeInt(
                                      e.target.value,
                                      draft.workload.batchEligiblePercent,
                                    ),
                                  ),
                                ),
                              )
                            }
                            className="w-full rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] px-2 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                    </div>

                    {draft.notes.length > 0 && (
                      <p className="text-[11px] text-[var(--text-ash)]">
                        {draft.notes.join(" ")}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="ai-apply-mode"
                    checked={applyMode === "replace"}
                    onChange={() => setApplyMode("replace")}
                    className="accent-[var(--accent-cherry)]"
                  />
                  <span>Replace editor rows</span>
                </label>
                <label
                  className={`inline-flex items-center gap-1.5 ${canAppend ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}
                >
                  <input
                    type="radio"
                    name="ai-apply-mode"
                    disabled={!canAppend}
                    checked={applyMode === "append"}
                    onChange={() => setApplyMode("append")}
                    className="accent-[var(--accent-cherry)]"
                  />
                  <span>Append to existing rows</span>
                </label>
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleConfirmApply}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm &amp; Apply to Editor</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
