import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { LeadCapturePanel } from "@/components/analyze/LeadCapturePanel";
import {
  formatPercent,
  formatSignedSavingsUsd,
  formatUsd,
} from "@/components/analyze/formatters";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { getPublicAppUrl } from "@/lib/reports/appUrl";
import { getPublicReportForRoute } from "@/lib/reports/publicReport";
import type { PublicReportSnapshotWorkload } from "@/lib/reports/publicSnapshot";

type PageProps = { params: Promise<{ slug: string }> };

export const instant = false;

function reportUrl(slug: string) {
  return `${getPublicAppUrl()}/r/${slug}`;
}

function isExpired(expiresAt: string) {
  const expires = Date.parse(expiresAt);
  return !Number.isFinite(expires) || expires <= Date.now();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const report = await getPublicReportForRoute(slug);
  if (!report || isExpired(report.expiresAt)) {
    return { title: "Public report not found", robots: { index: false } };
  }
  const s = report.publicSnapshot.summary;
  const url = reportUrl(slug);
  const title = `ModelMint report: ${formatUsd(s.verifiedMonthlySavingsUsd)}/mo verified savings`;
  const description = `Public ModelMint optimization report: baseline ${formatUsd(s.currentMonthlyUsd)}/mo reduced to ${formatUsd(s.verifiedOptimizedMonthlyUsd)}/mo with ${formatPercent(s.verifiedSavingsPct)} verified savings.`;
  const image = `${url}/opengraph-image`;
  return {
    metadataBase: new URL(getPublicAppUrl()),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "ModelMint", type: "website", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

function WorkloadCard({ workload }: { workload: PublicReportSnapshotWorkload }) {
  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">{workload.label}</h3>
            <p className="mt-1 text-sm text-smoke-300">{workload.taskType} · {workload.qualityRequirement} quality</p>
          </div>
          <Badge variant="cherry">{formatUsd(workload.verifiedSavingsUsd)}/mo verified savings</Badge>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-xs text-smoke-400">Monthly requests</dt><dd className="mt-1 font-mono text-smoke-100">{workload.monthlyRequests.toLocaleString()}</dd></div>
          <div><dt className="text-xs text-smoke-400">Avg input / output tokens</dt><dd className="mt-1 font-mono text-smoke-100">{workload.avgInputTokens.toLocaleString()} / {workload.avgOutputTokens.toLocaleString()}</dd></div>
          <div><dt className="text-xs text-smoke-400">Current model</dt><dd className="mt-1 text-smoke-100">{workload.currentProvider} · {workload.currentModelName}</dd></div>
          <div><dt className="text-xs text-smoke-400">Recommended model</dt><dd className="mt-1 text-smoke-100">{workload.recommendedProvider} · {workload.recommendedModelName}</dd></div>
          <div><dt className="text-xs text-smoke-400">Current monthly cost</dt><dd className="mt-1 font-mono text-smoke-100">{formatUsd(workload.currentMonthlyUsd)}</dd></div>
          <div><dt className="text-xs text-smoke-400">Verified optimized cost</dt><dd className="mt-1 font-mono text-smoke-100">{formatUsd(workload.verifiedOptimizedMonthlyUsd)}</dd></div>
          <div><dt className="text-xs text-smoke-400">Repeated prefix</dt><dd className="mt-1 font-mono text-smoke-100">{formatPercent(workload.repeatedPrefixPct)}</dd></div>
          <div><dt className="text-xs text-smoke-400">Batch eligible</dt><dd className="mt-1 font-mono text-smoke-100">{formatPercent(workload.batchEligiblePct)}</dd></div>
        </dl>
        <div className="grid gap-2 border-t border-smoke-800 pt-3 text-xs text-smoke-300 sm:grid-cols-2 lg:grid-cols-4">
          <p>Model downgrade: {formatSignedSavingsUsd(workload.downgradeDeltaUsd)}/mo</p>
          <p>Quality routing: {formatSignedSavingsUsd(workload.routingDeltaUsd)}/mo</p>
          <p>Prompt caching: {formatSignedSavingsUsd(workload.cachingDeltaUsd)}/mo</p>
          <p>Batch processing: {formatSignedSavingsUsd(workload.batchDeltaUsd)}/mo</p>
        </div>
        {workload.topOptions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-smoke-400">Top verified options</h4>
            <ul className="space-y-2">
              {workload.topOptions.map((option) => (
                <li key={`${option.provider}-${option.modelName}-${option.monthlyUsd}`} className="rounded-md border border-smoke-800 bg-smoke-950/60 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-white">{option.provider} · {option.modelName}</span>
                    <span className="font-mono text-smoke-200">{formatUsd(option.monthlyUsd)}/mo · {option.qualityBand}</span>
                  </div>
                  <p className="mt-1 text-xs text-smoke-400">{option.tradeoffNote}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export default async function PublicReportPage({ params }: PageProps) {
  const { slug } = await params;
  const report = await getPublicReportForRoute(slug);
  if (!report || isExpired(report.expiresAt)) notFound();

  const snapshot = report.publicSnapshot;
  const s = snapshot.summary;
  const a = snapshot.assumptions;
  const techniques = [
    snapshot.workloads.some((w) => w.downgradeDeltaUsd > 0) ? "Model downgrade" : null,
    snapshot.workloads.some((w) => w.routingDeltaUsd > 0) ? "Quality-aware routing" : null,
    snapshot.workloads.some((w) => w.cachingDeltaUsd > 0) ? "Prompt caching" : null,
    snapshot.workloads.some((w) => w.batchDeltaUsd > 0) ? "Batch processing" : null,
  ].filter((t): t is string => t !== null);

  return (
    <div className="flex min-h-screen flex-col bg-smoke-950">
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-smoke-800 bg-gradient-to-b from-smoke-900 to-smoke-950 px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <Badge variant="cherry">Public Report</Badge>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">LLM Cost Optimization Report</h1>
            <p className="mt-2 text-sm text-smoke-300">Published {new Date(report.createdAt).toISOString().slice(0, 10)} · {snapshot.workloads.length} workload{snapshot.workloads.length === 1 ? "" : "s"}</p>
          </div>
        </section>
        <section className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Baseline monthly", formatUsd(s.currentMonthlyUsd)],
              ["Optimized monthly", formatUsd(s.verifiedOptimizedMonthlyUsd)],
              ["Verified monthly savings", formatUsd(s.verifiedMonthlySavingsUsd)],
              ["Annualized savings", formatUsd(s.verifiedMonthlySavingsUsd * 12)],
              ["Savings", formatPercent(s.verifiedSavingsPct)],
            ].map(([label, value]) => (
              <Card key={label}><CardBody><p className="text-xs uppercase tracking-wider text-smoke-400">{label}</p><p className="mt-2 font-mono text-xl font-bold text-white">{value}</p></CardBody></Card>
            ))}
          </div>
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardBody className="space-y-3">
              <div className="flex items-center gap-2"><Badge variant="smoke">Hypothetical</Badge><h2 className="text-lg font-semibold text-white">Meterline discount scenario</h2></div>
              <p className="text-sm text-smoke-300">{a.meterlineDiscountDisclaimer}</p>
              <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <p>Post-discount monthly: {formatUsd(s.illustrativeMeterlineMonthlyUsd)}</p>
                <p>Meterline incremental savings: {formatUsd(s.illustrativeMeterlineSavingsUsd)}/mo</p>
                <p>Combined vs baseline: {formatUsd(s.currentMonthlyUsd - s.illustrativeMeterlineMonthlyUsd)}/mo</p>
                <p>CTA tier: {s.ctaTier.replaceAll("_", " ")}</p>
              </div>
            </CardBody>
          </Card>
          <Card><CardBody className="space-y-3"><h2 className="text-lg font-semibold text-white">Optimization techniques applied</h2><div className="flex flex-wrap gap-2">{techniques.length ? techniques.map((t) => <Badge key={t} variant="subtle">{t}</Badge>) : <Badge variant="subtle">No verified savings techniques applied</Badge>}</div></CardBody></Card>
          <Card><CardBody className="space-y-4"><h2 className="text-lg font-semibold text-white">Assumptions and methodology</h2><dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-xs text-smoke-400">Routing split</dt><dd className="mt-1 text-smoke-200">{a.routingSplitSource}</dd></div><div><dt className="text-xs text-smoke-400">Caching assumption</dt><dd className="mt-1 text-smoke-200">{a.cachingHitRateAssumption}</dd></div><div><dt className="text-xs text-smoke-400">Batch note</dt><dd className="mt-1 text-smoke-200">{a.batchTurnaroundNote}</dd></div><div><dt className="text-xs text-smoke-400">Catalog version</dt><dd className="mt-1 font-mono text-smoke-200">{snapshot.catalogVersion}</dd></div></dl><p className="text-sm text-smoke-300">Generated {snapshot.generatedAt.slice(0, 10)}. Results are catalog-priced estimates, not measured savings.</p></CardBody></Card>
          <div className="space-y-4"><h2 className="text-xl font-semibold text-white">Workload results</h2>{snapshot.workloads.map((workload) => <WorkloadCard key={workload.label} workload={workload} />)}</div>
          <LeadCapturePanel reportSlug={report.slug} intent="report_email" />
          <Card><CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-semibold text-white">Analyze your own workload</h2><p className="mt-1 text-sm text-smoke-300">Run a private ModelMint analysis and publish your own privacy-safe report.</p></div><ButtonLink href="/analyze" variant="primary">Start analysis</ButtonLink></CardBody></Card>
        </section>
      </main>
      <Footer />
    </div>
  );
}
