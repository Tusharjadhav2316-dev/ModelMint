import { Check, Lock, ShieldAlert, Sparkles, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

const PROBLEM_DIAGNOSTICS = [
  {
    index: "01",
    title: "Expensive flagship models handling simple tasks",
    description:
      "Teams default to frontier models for classification, extraction, and short summaries that mid-tier or compact models handle reliably.",
    tag: "Model Over-Provisioning",
    meterWidth: "w-[82%]",
  },
  {
    index: "02",
    title: "Repeated prompts creating avoidable token costs",
    description:
      "Long system instructions and shared context get billed at full input rates when prompt caching or 24-hour batch windows could apply.",
    tag: "Uncached Prefix & Async",
    meterWidth: "w-[68%]",
  },
  {
    index: "03",
    title: "No visibility into quality-safe alternatives",
    description:
      "Raw token price tables ignore task-specific quality requirements, making it risky to downgrade without an auditable baseline.",
    tag: "Blind Downgrade Risk",
    meterWidth: "w-[91%]",
  },
];

export function ProblemShowcase() {
  return (
    <section
      id="problem"
      className="relative border-b border-[var(--border-subtle)] bg-[var(--bg-deep)]/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left Column: Editorial Lead + 3D Stacked Spend-Leakage Prism */}
          <div className="space-y-8 lg:col-span-5">
            <div className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cherry)]">
                The Problem
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-[2.15rem] lg:leading-[1.15]">
                More AI usage shouldn&apos;t mean uncontrolled API spending.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                As AI products scale, silent inefficiencies compound across
                prompts, model tiers, and batchable background jobs.
              </p>
            </div>

            {/* 3D Layered Token-Waste Prism */}
            <div className="slab-3d bg-micro-grid prism-perspective relative overflow-hidden p-5 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -left-10 h-40 w-40 rounded-full bg-[radial-gradient(circle,var(--accent-cherry-glow),transparent_70%)]"
              />
              <div className="relative flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Spend Leakage Anatomy
                </span>
                <span className="font-mono text-[11px] text-[var(--text-ash)]">
                  Illustrative Split
                </span>
              </div>

              <div className="prism-stack-3d relative mt-5 space-y-3 py-1">
                {/* Layer 1 */}
                <div
                  className="rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[linear-gradient(135deg,var(--accent-cherry-glow)_0%,rgba(12,12,12,0.96)_85%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_28px_-12px_rgba(0,0,0,0.95)]"
                  style={{ transform: "translateZ(24px)" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      Layer 01 &middot; Oversized Tier
                    </span>
                    <span className="font-mono text-[var(--accent-cherry)]">
                      High Impact
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--surface-smoke)]">
                    <div className="h-full w-[78%] rounded-full bg-[var(--accent-cherry)] shadow-[0_0_10px_var(--accent-cherry)]" />
                  </div>
                </div>

                {/* Layer 2 */}
                <div
                  className="rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[linear-gradient(155deg,rgba(45,45,45,0.5)_0%,rgba(12,12,12,0.96)_90%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_24px_-12px_rgba(0,0,0,0.9)] sm:translate-x-2"
                  style={{ transform: "translateZ(10px)" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      Layer 02 &middot; Uncached System Prefix
                    </span>
                    <span className="font-mono text-[var(--text-muted)]">
                      Repeated Input
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-deep)]">
                    <div className="h-full w-[58%] rounded-full bg-[var(--text-muted)]" />
                  </div>
                </div>

                {/* Layer 3 */}
                <div
                  className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[rgba(10,10,10,0.94)] p-3.5 shadow-[0_8px_18px_-10px_rgba(0,0,0,0.9)] sm:translate-x-4"
                  style={{ transform: "translateZ(-4px)" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-muted)]">
                      Layer 03 &middot; Sync-Priced Async Jobs
                    </span>
                    <span className="font-mono text-[var(--text-ash)]">
                      24h Deferrable
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--surface-smoke)]">
                    <div className="h-full w-[42%] rounded-full bg-[var(--text-ash)]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Numbered Diagnostic Index (Non-Boxy) */}
          <div className="lg:col-span-7">
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {PROBLEM_DIAGNOSTICS.map((item) => (
                <article
                  key={item.index}
                  className="group relative flex flex-col gap-4 py-7 transition-colors sm:flex-row sm:items-start sm:gap-7 sm:py-8"
                >
                  {/* Oversized mono step marker */}
                  <div className="flex items-center gap-3 sm:block sm:w-16 sm:shrink-0">
                    <span className="font-mono text-2xl font-bold tracking-tight text-[var(--accent-cherry)] sm:text-3xl">
                      {item.index}
                    </span>
                    <div className="h-px flex-1 bg-[var(--border-subtle)] sm:mt-3 sm:w-8" />
                  </div>

                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-semibold leading-snug text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                      <span className="rounded-full border border-[var(--border-smoke)] bg-[rgba(37,37,37,0.4)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {item.description}
                    </p>
                    <div className="pt-1.5">
                      <div className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-[var(--surface-smoke)]">
                        <div
                          className={`h-full ${item.meterWidth} rounded-full bg-gradient-to-r from-[var(--accent-cherry-deep)] to-[var(--accent-cherry)] opacity-85 transition-opacity group-hover:opacity-100`}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PipelineShowcase() {
  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden border-b border-[var(--border-subtle)] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cherry)]">
              How It Works
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Three structured stages from raw spend to clear decisions.
            </h2>
          </div>
          <p className="font-mono text-xs text-[var(--text-ash)]">
            Deterministic pipeline &middot; Zero opaque AI guesses
          </p>
        </div>

        {/* Staggered 3D Depth-Cascade Pipeline */}
        <div className="relative mt-12">
          {/* Connecting Cherry-Red conduit rail behind slabs on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-8 left-8 hidden h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent opacity-45 lg:block"
          />

          <div className="grid gap-6 lg:grid-cols-3 lg:items-start lg:gap-7">
            {/* Stage 01 */}
            <article className="slab-3d relative flex flex-col justify-between gap-6 p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[var(--accent-cherry)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-cherry)]" />
                    STAGE 01
                  </span>
                  <Badge variant="subtle" className="font-mono text-[11px]">
                    Intake launches Day 2
                  </Badge>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    Describe your workload
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    Enter request counts, token averages, and task types manually
                    or extract them from plain English with full manual review.
                  </p>
                </div>

                {/* Embedded tactile workload token preview */}
                <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5 font-mono text-[11px]">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded border border-[var(--border-smoke)] bg-[var(--surface-smoke)] px-2 py-0.5 text-[var(--text-primary)]">
                      1.2M reqs/mo
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[var(--text-muted)]">
                      1,800 in tok
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] px-2 py-0.5 text-[var(--text-muted)]">
                      65% prefix
                    </span>
                    <span className="rounded border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] px-2 py-0.5 text-[var(--text-primary)]">
                      40% 24h batch
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* Stage 02 (Staggered downward for 3D architectural rhythm) */}
            <article className="slab-3d relative flex flex-col justify-between gap-6 p-6 lg:mt-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[var(--accent-cherry)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-cherry)]" />
                    STAGE 02
                  </span>
                  <Badge variant="subtle" className="font-mono text-[11px]">
                    Engine launches Day 3
                  </Badge>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    Analyze cost and model suitability
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    A deterministic engine enforces your task quality floor
                    first, then evaluates routing, caching, and batching
                    without double-counting.
                  </p>
                </div>

                {/* Embedded quality gate filter preview */}
                <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-[var(--text-ash)]">
                    <span>Quality Floor</span>
                    <span className="text-[var(--text-primary)]">Standard+</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--text-muted)]">
                    <span>Eligible Models</span>
                    <span className="text-[var(--accent-cherry)]">
                      Filtered deterministically
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* Stage 03 (Staggered slightly elevated) */}
            <article className="slab-3d relative flex flex-col justify-between gap-6 p-6 lg:-mt-3">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent"
              />
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[var(--accent-cherry)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-cherry)]" />
                    STAGE 03
                  </span>
                  <Badge variant="subtle" className="font-mono text-[11px]">
                    Reports launch Day 4
                  </Badge>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                    Discover optimization opportunities
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    Compare your top three eligible models, review honest
                    trade-offs, and publish a consent-gated shareable report.
                  </p>
                </div>

                {/* Embedded waterfall mini-bars */}
                <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5">
                  <div className="grid grid-cols-4 items-end gap-2 h-10">
                    <div className="h-full rounded-sm bg-[var(--text-ash)]/60" />
                    <div className="h-7 rounded-sm bg-[var(--text-muted)]/70" />
                    <div className="h-5 rounded-sm bg-[var(--accent-cherry-deep)]" />
                    <div className="h-3.5 rounded-sm bg-[var(--accent-cherry)]" />
                  </div>
                  <div className="flex justify-between font-mono text-[10px] text-[var(--text-ash)]">
                    <span>Base</span>
                    <span>Route</span>
                    <span>Cache</span>
                    <span>Batch</span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ArchitectureShowcase() {
  return (
    <section
      id="features"
      className="relative border-b border-[var(--border-subtle)] bg-[var(--bg-deep)]/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cherry)]">
              Platform Architecture
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Built for transparent, auditable LLM optimization.
            </h2>
          </div>
          <Badge variant="smoke" className="w-fit font-mono">
            Day 1 Foundation Live
          </Badge>
        </div>

        {/* Asymmetric 2-Row Bento Grid with Embedded 3D/Tactile Previews */}
        <div className="mt-10 grid gap-6 lg:grid-cols-12">
          {/* Bento 1 (7 cols): Quality-Gated Engine */}
          <article className="slab-3d relative overflow-hidden p-6 sm:p-7 lg:col-span-7">
            <div className="grid gap-6 md:grid-cols-12 md:items-center">
              <div className="space-y-3 md:col-span-6">
                <Badge variant="cherry" className="font-mono text-[11px]">
                  Day 3 Milestone
                </Badge>
                <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                  Quality-Gated Deterministic Engine
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  Models are filtered against task-specific capability bands
                  before pricing is compared—supporting zero-savings and
                  quality-upgrade verdicts honestly.
                </p>
              </div>

              {/* Embedded Capability Floor Matrix */}
              <div className="rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[var(--bg-jet)] p-4 md:col-span-6">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 text-[11px] font-mono text-[var(--text-ash)]">
                  <span>Task Quality Matrix</span>
                  <span className="text-[var(--accent-cherry)]">Floor Enforced</span>
                </div>
                <div className="mt-3 space-y-2.5 font-mono text-[11px]">
                  {[
                    { task: "Classification", tier: "Standard+", status: "Pass" },
                    { task: "Code Gen", tier: "High+", status: "Pass" },
                    { task: "Reasoning", tier: "Frontier", status: "Strict" },
                  ].map((row) => (
                    <div
                      key={row.task}
                      className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-deep)] px-3 py-2"
                    >
                      <span className="text-[var(--text-primary)]">{row.task}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-muted)]">{row.tier}</span>
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-cherry-glow)] text-[var(--accent-cherry)]">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>

          {/* Bento 2 (5 cols): Plain-English AI Intake */}
          <article className="slab-3d relative flex flex-col justify-between gap-5 p-6 sm:p-7 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="subtle" className="font-mono text-[11px]">
                  Day 2 Milestone
                </Badge>
                <Sparkles
                  className="h-4 w-4 text-[var(--accent-cherry)]"
                  aria-hidden="true"
                />
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                Plain-English AI Intake
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                Extract structured parameters via Gemini with explicit provenance
                tags and a mandatory human review gate before calculation.
              </p>
            </div>

            <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-jet)] p-3.5 font-mono text-[11px]">
              <div className="flex items-center gap-2 text-[var(--text-ash)]">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>&ldquo;2M support tickets/mo on flagship...&rdquo;</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="rounded-full border border-[var(--border-smoke)] bg-[var(--surface-smoke)] px-2.5 py-0.5 text-[var(--text-primary)]">
                  Provided
                </span>
                <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-muted)]">
                  Inferred
                </span>
                <span className="rounded-full border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] px-2.5 py-0.5 text-[var(--text-primary)]">
                  Missing &rarr; Review
                </span>
              </div>
            </div>
          </article>

          {/* Bento 3 (5 cols): Caching & Disjoint Batch Partition */}
          <article className="slab-3d relative flex flex-col justify-between gap-5 p-6 sm:p-7 lg:col-span-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="subtle" className="font-mono text-[11px]">
                  Day 3 Milestone
                </Badge>
                <ShieldAlert
                  className="h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </div>
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                Non-Overlapping Cache &amp; Batch
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                Separates input/output token rates, enforces minimum prefix
                thresholds, and partitions 24h batch traffic cleanly.
              </p>
            </div>

            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-jet)] p-3.5 font-mono text-[11px]">
              <div className="flex justify-between text-[var(--text-muted)]">
                <span>Realtime Cached</span>
                <span>24h Batch Slice</span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-smoke)]">
                <div className="w-[62%] bg-[var(--accent-cherry)]" />
                <div className="w-[38%] border-l-2 border-[var(--bg-jet)] bg-[var(--text-ash)]" />
              </div>
              <p className="text-[10px] text-[var(--text-ash)]">
                Disjoint traffic partition prevents double-counting
              </p>
            </div>
          </article>

          {/* Bento 4 (7 cols): Consent-Gated Shareable Reports */}
          <article className="slab-3d relative overflow-hidden p-6 sm:p-7 lg:col-span-7">
            <div className="grid gap-6 md:grid-cols-12 md:items-center">
              <div className="space-y-3 md:col-span-6">
                <Badge variant="subtle" className="font-mono text-[11px]">
                  Day 4 Milestone
                </Badge>
                <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                  Consent-Gated Public Reports
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  Publish dynamic Open Graph snapshots independently of email
                  capture. Contact details and lead IDs stay strictly isolated.
                </p>
              </div>

              {/* 3D Mini Shareable Card Preview */}
              <div className="md:col-span-6">
                <div className="report-tilt-3d rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[linear-gradient(155deg,rgba(45,45,45,0.44)_0%,var(--bg-jet)_86%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),var(--shadow-floating)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 font-mono text-[11px]">
                    <span className="text-[var(--text-primary)]">/r/wk-84f2</span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent-cherry)]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      PII Stripped
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-xs text-[var(--text-muted)]">
                      Verified Monthly Savings
                    </span>
                    <span className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                      48.2%
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-[10px] text-[var(--text-ash)]">
                    Explicit consent required &middot; Email capture optional
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
