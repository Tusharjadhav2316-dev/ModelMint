import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { HeroVisual } from "@/components/landing/HeroVisual";

const PROBLEM_POINTS = [
  {
    icon: Cpu,
    title: "Expensive flagship models handling simple tasks",
    description:
      "Teams default to frontier models for classification, extraction, and short summaries that mid-tier or compact models handle reliably.",
  },
  {
    icon: Layers,
    title: "Repeated prompts creating avoidable token costs",
    description:
      "Long system instructions and shared context get billed at full input rates when prompt caching or 24-hour batch windows could apply.",
  },
  {
    icon: ShieldCheck,
    title: "No visibility into quality-safe alternatives",
    description:
      "Raw token price tables ignore task-specific quality requirements, making it risky to downgrade without an auditable baseline.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Describe your workload",
    description:
      "Enter token volumes, request counts, and task requirements manually or paste a plain-English summary for structured review.",
    status: "Intake launches Day 2",
  },
  {
    step: "02",
    title: "Analyze cost and model suitability",
    description:
      "A deterministic engine filters eligible models against your quality floor and evaluates routing, caching, and batch levers sequentially.",
    status: "Engine launches Day 3",
  },
  {
    step: "03",
    title: "Discover optimization opportunities",
    description:
      "Inspect per-workload savings, compare top three eligible models, and share a privacy-safe report link with your team.",
    status: "Reports launch Day 4",
  },
];

const PLANNED_FEATURES = [
  {
    icon: Sparkles,
    title: "Plain-English AI Intake",
    description:
      "Extract structured workload parameters with explicit provided, inferred, and missing indicators before any numbers run.",
    badge: "Day 2 Milestone",
  },
  {
    icon: SlidersHorizontal,
    title: "Quality-Gated Cost Engine",
    description:
      "Deterministic pricing across six providers with non-overlapping marginal savings for model selection, routing, caching, and batching.",
    badge: "Day 3 Milestone",
  },
  {
    icon: TrendingDown,
    title: "Actionable Breakdown & Sharing",
    description:
      "Clear top-three model trade-offs, honest no-savings or upgrade verdicts, and consent-based shareable report pages.",
    badge: "Day 4 Milestone",
  },
];

export default function HomePage() {
  return (
    <div className="bg-smoke-stage flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
            <div className="animate-enter space-y-6 lg:col-span-6">
              <Badge variant="cherry">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cherry)]"
                />
                <span>LLM Cost Intelligence Platform</span>
              </Badge>

              <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Your LLM Bill{" "}
                <span className="text-[var(--accent-cherry)]">
                  Doesn&apos;t Have to Be
                </span>{" "}
                This High.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
                ModelMint analyzes your AI workload, finds quality-suitable
                alternatives and shows how much you could save on LLM API
                costs.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <ButtonLink href="/analyze" variant="primary" size="lg">
                  <span>Analyze Your Costs</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href="/#how-it-works" variant="secondary" size="lg">
                  <span>See How It Works</span>
                </ButtonLink>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--text-ash)]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[var(--accent-cherry)]"
                    aria-hidden="true"
                  />
                  Deterministic pricing math
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[var(--accent-cherry)]"
                    aria-hidden="true"
                  />
                  Quality-first model matching
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[var(--accent-cherry)]"
                    aria-hidden="true"
                  />
                  No login required to estimate
                </span>
              </div>
            </div>

            <div className="animate-enter-delay lg:col-span-6">
              <HeroVisual />
            </div>
          </div>
        </section>

        {/* Problem Statement Section */}
        <section
          id="problem"
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-deep)]/65 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cherry)]">
                The Problem
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                More AI usage shouldn&apos;t mean uncontrolled API spending.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                As AI products scale, silent inefficiencies compound across
                prompts, model tiers, and batchable background jobs.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {PROBLEM_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="surface-card flex flex-col gap-4 p-6 transition-colors hover:border-[var(--border-smoke)]"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[var(--accent-cherry-glow)] text-[var(--accent-cherry)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold leading-snug text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-b border-[var(--border-subtle)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cherry)]">
                How It Works
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                Three structured steps from raw spend to clear decisions.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="surface-card relative flex flex-col justify-between gap-6 p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-[var(--accent-cherry)]">
                        STEP {item.step}
                      </span>
                      <Badge variant="subtle" className="font-mono text-[11px]">
                        {item.status}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Planned Architecture & Features Preview */}
        <section
          id="features"
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-deep)]/65 py-16 sm:py-20"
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

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {PLANNED_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="surface-card flex flex-col justify-between gap-5 p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--surface-smoke)] text-[var(--text-primary)]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <Badge variant="subtle" className="font-mono text-[11px]">
                          {feature.badge}
                        </Badge>
                      </div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)]">
                        {feature.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="surface-card relative overflow-hidden p-8 text-center shadow-[var(--shadow-floating)] sm:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_65%_at_50%_0%,var(--accent-cherry-glow),transparent_70%)]"
              />
              <div className="relative space-y-5">
                <h2 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                  Spend Smarter.{" "}
                  <span className="text-[var(--accent-cherry)]">Build More.</span>
                </h2>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                  Prepare your workload breakdown now or check the analyzer
                  workspace as ModelMint moves through its build milestones.
                </p>
                <div className="pt-2">
                  <ButtonLink href="/analyze" variant="primary" size="lg">
                    <span>Start Optimizing</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </ButtonLink>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
