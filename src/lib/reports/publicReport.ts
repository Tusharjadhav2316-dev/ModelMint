import { getPublicReportBySlug } from "@/lib/db/reports";
import type { PublicReport } from "@/lib/types/database";

export async function getPublicReportForRoute(
  slug: string,
): Promise<PublicReport | null> {
  try {
    return await getPublicReportBySlug(slug);
  } catch {
    throw new Error("Public report is temporarily unavailable.");
  }
}
