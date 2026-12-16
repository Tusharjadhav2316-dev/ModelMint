import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-deep)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="space-y-2.5">
          <BrandMark href="/" size="sm" />
          <p className="max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
            Deterministic LLM cost intelligence to eliminate over-provisioning
            without sacrificing task quality.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--text-muted)]"
        >
          <Link
            href="/#problem"
            className="focus-ring rounded-[var(--radius-sm)] hover:text-[var(--text-primary)]"
          >
            Why ModelMint
          </Link>
          <Link
            href="/#how-it-works"
            className="focus-ring rounded-[var(--radius-sm)] hover:text-[var(--text-primary)]"
          >
            How It Works
          </Link>
          <Link
            href="/#features"
            className="focus-ring rounded-[var(--radius-sm)] hover:text-[var(--text-primary)]"
          >
            Features
          </Link>
          <Link
            href="/analyze"
            prefetch={false}
            className="focus-ring rounded-[var(--radius-sm)] text-[var(--text-primary)] hover:text-[var(--accent-cherry)]"
          >
            Analyze Costs
          </Link>
        </nav>
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-[var(--text-ash)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>&copy; 2026 ModelMint. Built for the Meterline Engineering Assignment.</p>
          <p className="inline-flex items-center gap-2 font-mono">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent-cherry)]"
            />
            <span>Deterministic cost modeling &middot; Live</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
