import Link from "next/link";
import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BASE_CLASSES =
  "focus-ring inline-flex items-center justify-center gap-2 font-medium transition-all duration-[var(--duration-base)] rounded-[var(--radius-md)] cursor-pointer select-none whitespace-nowrap";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent-cherry)] bg-[linear-gradient(180deg,var(--accent-cherry)_0%,var(--accent-cherry-deep)_100%)] text-[var(--text-primary)] border border-[var(--accent-cherry-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_0_0_rgba(120,8,30,0.9),var(--shadow-cherry)] hover:brightness-110 active:translate-y-0.5 active:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_0_0_rgba(120,8,30,0.9)]",
  secondary:
    "bg-[linear-gradient(180deg,var(--surface-elevated)_0%,var(--surface-smoke)_100%)] text-[var(--text-primary)] border border-[var(--border-smoke)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_0_0_rgba(10,10,10,0.95)] hover:border-[var(--border-strong)] hover:brightness-110 active:translate-y-0.5",
  ghost:
    "bg-transparent text-[var(--text-muted)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[rgba(255,255,255,0.05)]",
};

const DISABLED_CLASSES =
  "disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none disabled:hover:bg-[var(--surface-smoke)] disabled:hover:translate-y-0";

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${DISABLED_CLASSES} ${SIZE_CLASSES[size]} ${className}`.trim();
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}

interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  prefetch?: boolean;
  children: ReactNode;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  prefetch,
  className = "",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </Link>
  );
}
