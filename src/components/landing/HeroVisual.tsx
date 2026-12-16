import { Badge } from "@/components/ui/Badge";

export function HeroVisual() {
  return (
    <div className="hero-perspective relative mx-auto w-full max-w-[510px] py-6 sm:py-8">
      {/* Volumetric smoky radial lighting */}
      <div
        aria-hidden="true"
        className="animate-smoke-breathe pointer-events-none absolute -inset-8 rounded-full bg-[radial-gradient(circle_at_58%_42%,var(--accent-cherry-glow),rgba(51,51,51,0.34)_48%,transparent_72%)]"
      />

      <div className="hero-stage-3d relative">
        {/* Top-left floating Z-plane tag */}
        <div
          aria-hidden="true"
          className="animate-hero-chip-top surface-glass relative z-20 mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-mono text-[var(--text-primary)] sm:mb-[-14px] sm:ml-4"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cherry)] shadow-[0_0_8px_var(--accent-cherry)]" />
          <span>Deterministic Cost Engine</span>
        </div>

        {/* Back smoke depth plate moving on deep Z-plane */}
        <div
          aria-hidden="true"
          className="animate-hero-back absolute inset-x-3 top-6 -bottom-2 rounded-[var(--radius-xl)] border border-[var(--border-smoke)] bg-[linear-gradient(155deg,rgba(51,51,51,0.45)_0%,rgba(5,5,5,0.94)_100%)] shadow-[0_28px_60px_-14px_rgba(0,0,0,0.95)]"
        />

        {/* Main 3D extruded floating panel moving forward & backward */}
        <div className="animate-hero-main surface-card relative z-10 overflow-hidden p-5 shadow-[var(--shadow-floating)] sm:p-6">
          {/* Top cherry-red illuminated bezel */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--accent-cherry)] to-transparent opacity-95"
          />
          {/* Specular corner glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full bg-[radial-gradient(circle,var(--accent-cherry-glow),transparent_68%)]"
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

          {/* Primary KPIs with inner recessed 3D wells */}
          <div className="relative mt-5 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[linear-gradient(180deg,rgba(5,5,5,0.92)_0%,rgba(16,16,16,0.96)_100%)] p-3.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75),0_1px_0_rgba(255,255,255,0.06)]">
              <p className="text-xs text-[var(--text-ash)]">Current Spend</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                $4,820
                <span className="text-xs font-normal text-[var(--text-ash)]">/mo</span>
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--accent-cherry-border)] bg-[linear-gradient(155deg,var(--accent-cherry-glow)_0%,var(--bg-deep)_78%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_24px_-12px_var(--accent-cherry-glow)]">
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
              <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[rgba(255,255,255,0.025)] px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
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

              <div className="rounded-[var(--radius-md)] border border-[var(--border-smoke)] bg-[linear-gradient(180deg,rgba(37,37,37,0.44)_0%,rgba(20,20,20,0.8)_100%)] px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Optimized: Quality-Matched + Cache
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">$2,130</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-deep)]">
                  <div className="h-full w-[44%] rounded-full bg-[linear-gradient(90deg,var(--accent-cherry-deep),var(--accent-cherry))] shadow-[0_0_12px_var(--accent-cherry)]" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom status strip */}
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-[11px] text-[var(--text-ash)]">
            <span className="font-mono">Quality floor: Enforced</span>
            <span className="font-mono text-[var(--text-muted)]">
              Sample values &middot; Verified pricing engine
            </span>
          </div>
        </div>

        {/* Bottom-right foreground floating chip moving closest to viewer */}
        <div
          aria-hidden="true"
          className="animate-hero-chip surface-glass relative z-20 mt-3 flex w-fit items-center gap-2.5 rounded-[var(--radius-md)] px-3.5 py-2.5 text-xs shadow-[var(--shadow-floating)] sm:ml-auto sm:-mt-3 sm:mr-2"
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
