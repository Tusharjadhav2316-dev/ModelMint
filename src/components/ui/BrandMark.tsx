import Link from "next/link";

interface BrandMarkProps {
  href?: string;
  size?: "sm" | "md";
}

export function BrandMark({ href = "/", size = "md" }: BrandMarkProps) {
  const iconDim = size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize = size === "sm" ? "text-base" : "text-lg";

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        aria-hidden="true"
        className={`relative inline-flex ${iconDim} items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-smoke)] bg-[var(--bg-deep)] shadow-[0_0_20px_-6px_var(--accent-cherry-glow)]`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 16.5L12 20.5L20 16.5"
            stroke="var(--text-ash)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 12L12 16L20 12"
            stroke="var(--text-muted)"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 3.5L20 7.5L12 11.5L4 7.5L12 3.5Z"
            fill="var(--accent-cherry)"
            fillOpacity="0.24"
            stroke="var(--accent-cherry)"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        className={`${textSize} font-semibold tracking-tight text-[var(--text-primary)]`}
      >
        Model<span className="text-[var(--accent-cherry)]">Mint</span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="focus-ring rounded-[var(--radius-sm)]">
      {content}
    </Link>
  );
}
