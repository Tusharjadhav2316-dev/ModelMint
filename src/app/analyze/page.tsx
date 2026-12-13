import type { Metadata } from "next";
import { ArrowLeft, Wrench } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Workload Analyzer",
  description:
    "ModelMint workload analyzer workspace — currently under Day 1 foundation setup.",
};

export default function AnalyzePlaceholderPage() {
  return (
    <div className="bg-smoke-stage flex min-h-screen flex-col">
      <Navbar />

      <main className="flex flex-1 items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="surface-card relative w-full max-w-2xl overflow-hidden p-7 shadow-[var(--shadow-floating)] sm:p-10">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent"
          />

          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="cherry">
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In Preparation</span>
              </Badge>
              <span className="font-mono text-xs text-[var(--text-ash)]">
                Route: /analyze &middot; Day 1 Shell
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                The ModelMint Workload Analyzer is being prepared.
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                Day 1 establishes the application foundation, design system, and
                public landing experience. Interactive workload modeling and
                cost optimization are scheduled next.
              </p>
            </div>

            <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-4 text-xs text-[var(--text-muted)] sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-mono text-[var(--text-primary)]">
                  Day 2 &middot; Workload Intake
                </p>
                <p>
                  Six-provider model catalog (18+ models), multi-workload form,
                  and Gemini plain-English extraction with manual review.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-mono text-[var(--text-primary)]">
                  Day 3 &middot; Cost Engine &amp; Results
                </p>
                <p>
                  Quality-gated model recommendations, prompt caching, batch
                  pricing, and savings breakdown dashboard.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <ButtonLink href="/" variant="secondary" size="md">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Overview</span>
              </ButtonLink>
              <ButtonLink href="/#how-it-works" variant="ghost" size="md">
                <span>Review How It Works</span>
              </ButtonLink>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
