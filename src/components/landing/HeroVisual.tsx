import { Badge } from "@/components/ui/Badge";

export function HeroVisual() {
  return (
    <div className="hero-perspective relative mx-auto w-full max-w-[500px] py-6 sm:py-8">
      {/* Breathing smoky radial lighting */}
      <div
        aria-hidden="true"
        className="animate-smoke-breathe pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle_at_60%_40%,var(--accent-cherry-glow),rgba(51,51,51,0.28)_48%,transparent_72%)]"
      />

      <div className="hero-stage-3d relative">
        {/* Back smoke depth plate moving on deeper Z-plane */}
        <div
          aria-hidden="true"
          className="animate-hero-back absolute inset-x-3 top-2 -bottom-2 rounded-[var(--radius-xl)] border border-[var(--border-smoke)] bg-[linear-gradient(155deg,rgba(37,37,37,0.45)_0%,rgba(5,5,5,0.92)_100%)] opacity-85"
        />

        {/* Main floating cost-analysis panel moving continuously forward & backward */}
        <div className="animate-hero-main surface-card relative overflow-hidden p-5 shadow-[var(--shadow-floating)] sm:p-6">
          {/* Top cherry-red illuminated edge */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent opacity-90"
          />
          {/* Subtle top-right smoke sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[radial-gradient(circle,var(--accent-cherry-glow),transparent_70%)]"
          />

          <div className="relative flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[var(--accent-cherry)] shadow-[0_0_10px_var(--accent-cherry)]"
              />
              <span className="text-xs font-medium tracking-wider uppercase text-[var(--text-muted)]">
                Cost Analysis Preview
              </span>
            </div>
            <Badge variant="subtle" className="font-mono text-[11px]">
              Illustrative Demo
            </Badge>
          </div>

          {/* Primary KPIs */}
          <div className="relative mt-5 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <p className="text-xs text-[var(--text-ash)]">Current Spend</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                $4,820
                <span className="text-xs font-normal text-[var(--text-ash)]">/mo</span>
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[linear-gradient(155deg,var(--accent-cherry-glow)_0%,var(--bg-deep)_78%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <p className="text-xs text-[var(--text-muted)]">Potential Savings</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                -$2,690
                <span className="ml-1.5 text-xs font-medium text-[var(--accent-cherry)]">
                  -55.8%
                </span>
              </p>
            </div>
          </div>

          {/* Model-cost comparison bars */}
          <div className="relative mt-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[var(--text-ash)]">
              <span>Example Model Comparison</span>
              <span className="font-mono">Illustrative $/mo</span>
            </div>

            <div className="space-y-2">
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.02)] px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-muted)]">
                    Current: Frontier Model (All Traffic)
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">$4,820</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-smoke)]">
                  <div className="h-full w-full rounded-full bg-[var(--text-ash)]" />
                </div>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[rgba(37,37,37,0.38)] px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Optimized: Quality-Matched + Cache
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">$2,130</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-smoke)]">
                  <div className="h-full w-[44%] rounded-full bg-[var(--accent-cherry)] shadow-[0_0_12px_var(--accent-cherry)]" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom status strip */}
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-[11px] text-[var(--text-ash)]">
            <span className="font-mono">Quality floor: Enforced</span>
            <span className="font-mono text-[var(--text-muted)]">
              Sample values &middot; Engine in Day 3
            </span>
          </div>
        </div>

        {/* Foreground floating accent chip moving forward toward the viewer */}
        <div
          aria-hidden="true"
          className="animate-hero-chip surface-glass relative mt-3 flex w-fit items-center gap-2.5 rounded-[var(--radius-md)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-floating)] sm:ml-auto sm:-mt-3 sm:mr-2"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent-cherry)] shadow-[0_0_8px_var(--accent-cherry)]" />
          <span className="font-mono text-[var(--text-primary)]">
            Prefix Cache + Batch Eligible
          </span>
        </div>
      </div>
    </div>
  );
}
