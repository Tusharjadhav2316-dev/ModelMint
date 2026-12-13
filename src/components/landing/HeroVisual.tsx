import { Badge } from "@/components/ui/Badge";

export function HeroVisual() {
  return (
    <div className="hero-perspective relative mx-auto w-full max-w-[490px] py-4 sm:py-6">
      {/* Smoke-inspired radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle_at_62%_38%,var(--accent-cherry-glow),rgba(51,51,51,0.22)_46%,transparent_72%)]"
      />

      {/* 3D tilted plane */}
      <div className="hero-tilt-plane relative">
        {/* Back smoke depth plate */}
        <div
          aria-hidden="true"
          className="absolute inset-x-4 top-3 -bottom-3 rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] opacity-75"
          style={{ transform: "translateZ(-24px)" }}
        />

        {/* Main floating cost-analysis panel */}
        <div className="surface-card relative overflow-hidden p-5 sm:p-6 shadow-[var(--shadow-floating)]">
          {/* Top cherry-red illuminated hairline */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent opacity-85"
          />

          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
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
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-deep)] p-3.5">
              <p className="text-xs text-[var(--text-ash)]">Current Spend</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                $4,820
                <span className="text-xs font-normal text-[var(--text-ash)]">/mo</span>
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[linear-gradient(155deg,var(--accent-cherry-glow)_0%,var(--bg-deep)_75%)] p-3.5">
              <p className="text-xs text-[var(--text-muted)]">Potential Savings</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                -$2,690
                <span className="ml-1.5 text-xs font-medium text-[var(--accent-cherry)]">
                  -55.8%
                </span>
              </p>
            </div>
          </div>

          {/* Simple model-cost comparison */}
          <div className="mt-5 space-y-2.5">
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

              <div className="rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[rgba(37,37,37,0.34)] px-3.5 py-2.5">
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
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-[11px] text-[var(--text-ash)]">
            <span className="font-mono">Quality floor: Enforced</span>
            <span className="font-mono text-[var(--text-muted)]">
              Sample values &middot; Engine in Day 3
            </span>
          </div>
        </div>

        {/* Floating layered accent chip */}
        <div
          aria-hidden="true"
          className="surface-glass mt-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-card)] sm:ml-auto sm:mt-0 sm:w-fit sm:translate-x-3 sm:-translate-y-4"
          style={{ transform: "translateZ(26px)" }}
        >
          <span className="h-2 w-2 rounded-full bg-[var(--accent-cherry)]" />
          <span className="font-mono text-[var(--text-primary)]">
            Prefix Cache + Batch Eligible
          </span>
        </div>
      </div>
    </div>
  );
}
