import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ButtonLink } from "@/components/ui/Button";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[rgba(5,5,5,0.82)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandMark href="/" />

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          <Link
            href="/#how-it-works"
            className="focus-ring rounded-[var(--radius-sm)] px-1 py-1 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            How It Works
          </Link>
          <Link
            href="/#features"
            className="focus-ring rounded-[var(--radius-sm)] px-1 py-1 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            Features
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ButtonLink href="/analyze" variant="primary" size="sm" prefetch={false}>
            <span>Analyze Your Costs</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
