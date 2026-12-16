import { ImageResponse } from "next/og";

import { formatUsd } from "@/components/analyze/formatters";
import { getPublicReportForRoute } from "@/lib/reports/publicReport";

export const alt = "ModelMint public optimization report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getPublicReportForRoute(slug);
  if (!report) {
    return new Response("Report not found", { status: 404 });
  }

  const summary = report.publicSnapshot.summary;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0b0d",
          color: "#f5f5f7",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>
          ModelMint
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05 }}>
            Public LLM cost optimization report
          </div>
          <div style={{ fontSize: 34, color: "#a1a1aa" }}>
            Verified monthly savings:{" "}
            {formatUsd(summary.verifiedMonthlySavingsUsd)}
          </div>
          <div style={{ fontSize: 26, color: "#71717a" }}>
            Baseline {formatUsd(summary.currentMonthlyUsd)}/mo → optimized{" "}
            {formatUsd(summary.verifiedOptimizedMonthlyUsd)}/mo
          </div>
        </div>
        <div style={{ fontSize: 24, color: "#f43f5e" }}>
          Estimates only · Meterline discount is hypothetical
        </div>
      </div>
    ),
    size,
  );
}
