import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-smoke-950 px-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-cherry-400">
        404
      </p>
      <h1 className="mt-3 text-3xl font-bold text-white">
        Report not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-smoke-300">
        This public report link is invalid, unpublished, or expired.
      </p>
      <div className="mt-6">
        <ButtonLink href="/analyze" variant="primary">
          Analyze a workload
        </ButtonLink>
      </div>
      <Link href="/" className="mt-4 text-sm text-smoke-400 hover:text-white">
        Back to ModelMint
      </Link>
    </main>
  );
}
