import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { HeroVisual } from "@/components/landing/HeroVisual";
import {
  ArchitectureShowcase,
  PipelineShowcase,
  ProblemShowcase,
} from "@/components/landing/LandingShowcases";

export default function HomePage() {
  return (
    <div className="bg-smoke-stage flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section with Unified 3D Perspective Floor & Volumetric Smoke */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
          {/* 3D receding architectural floor plane */}
          <div
            aria-hidden="true"
            className="hero-floor-3d pointer-events-none absolute inset-x-0 bottom-0 h-[360px] opacity-80"
          />
          {/* Volumetric dual smoke plumes spanning left & right columns */}
          <div
            aria-hidden="true"
            className="smoke-plume-a pointer-events-none absolute inset-0"
          />
          <div
            aria-hidden="true"
            className="smoke-plume-b pointer-events-none absolute inset-0"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
            <div className="animate-enter space-y-6 lg:col-span-6">
              <Badge variant="cherry" className="shadow-[0_0_24px_-6px_var(--accent-cherry-glow)]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cherry)] shadow-[0_0_8px_var(--accent-cherry)]"
                />
                <span>LLM Cost Intelligence Platform</span>
              </Badge>

              <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.07]">
                Your LLM Bill{" "}
                <span className="bg-[linear-gradient(125deg,var(--accent-cherry)_0%,color-mix(in_srgb,var(--accent-cherry)_65%,var(--text-primary))_52%,var(--accent-cherry-deep)_100%)] bg-clip-text text-transparent">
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
                <ButtonLink href="/analyze" variant="primary" size="lg" prefetch={false}>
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

        <ProblemShowcase />
        <PipelineShowcase />
        <ArchitectureShowcase />

        {/* Final CTA Section */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="slab-3d relative overflow-hidden p-8 text-center shadow-[var(--shadow-floating)] sm:p-12">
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
                  Prepare your workload breakdown now or jump straight into
                  the analyzer to see verified savings.
                </p>
                <div className="pt-2">
                  <ButtonLink href="/analyze" variant="primary" size="lg" prefetch={false}>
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
