import Link from "next/link";
import type { ButtonHTMLAttributes, AnchorHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BASE_CLASSES =
  "focus-ring inline-flex items-center justify-center gap-2 font-medium transition-all duration-[var(--duration-base)] rounded-[var(--radius-md)] cursor-pointer select-none whitespace-nowrap";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent-cherry)] text-[var(--text-primary)] border border-[var(--accent-cherry-border)] shadow-[var(--shadow-cherry)] hover:bg-[var(--accent-cherry-deep)] active:translate-y-px",
  secondary:
    "bg-[var(--surface-smoke)] text-[var(--text-primary)] border border-[var(--border-smoke)] hover:bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]",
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
  children: ReactNode;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </Link>
  );
}
