import type { ReactNode } from "react";

type BadgeVariant = "smoke" | "cherry" | "subtle";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  smoke:
    "bg-[var(--surface-smoke)] text-[var(--text-primary)] border-[var(--border-smoke)]",
  cherry:
    "bg-[var(--accent-cherry-glow)] text-[var(--text-primary)] border-[var(--accent-cherry-border)]",
  subtle:
    "bg-[rgba(255,255,255,0.03)] text-[var(--text-muted)] border-[var(--border-subtle)]",
};

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

export function Badge({
  variant = "smoke",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${BADGE_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
