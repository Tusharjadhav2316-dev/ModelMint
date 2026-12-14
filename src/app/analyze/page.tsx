import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { WorkloadAnalyzer } from "@/components/analyze/WorkloadAnalyzer";

export const metadata: Metadata = {
  title: "Analyze LLM Workloads",
  description:
    "Define your LLM workloads, current providers, quality floors, repeated-prefix share, and 24-hour batch eligibility on ModelMint.",
};

export default function AnalyzePage() {
  return (
    <div className="bg-smoke-stage flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <WorkloadAnalyzer />
      </main>

      <Footer />
    </div>
  );
}
