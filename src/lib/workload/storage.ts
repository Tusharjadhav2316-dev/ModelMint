import { z } from "zod";
import { WorkloadPortfolioSchema } from "@/lib/workload/validation";
import type { StoredWorkloadDraft, WorkloadItem } from "@/lib/types/workload";

export const WORKLOAD_STORAGE_KEY = "modelmint:workloads:v1";

const StoredWorkloadDraftSchema = z
  .object({
    version: z.literal(1),
    updatedAt: z.string().min(1),
    workloads: WorkloadPortfolioSchema,
  })
  .strict();

export type StorageLoadResult =
  | { status: "loaded"; draft: StoredWorkloadDraft }
  | { status: "empty" }
  | { status: "invalid"; reason: string }
  | { status: "unavailable" };

export function loadWorkloadsFromStorage(
  storage: Storage | null | undefined = typeof window !== "undefined"
    ? window.localStorage
    : undefined,
): StorageLoadResult {
  if (!storage) {
    return { status: "unavailable" };
  }

  try {
    const raw = storage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) {
      return { status: "empty" };
    }

    const parsedJson: unknown = JSON.parse(raw);
    const validated = StoredWorkloadDraftSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        status: "invalid",
        reason:
          validated.error.issues[0]?.message ??
          "Saved workload draft failed schema validation.",
      };
    }

    return { status: "loaded", draft: validated.data };
  } catch {
    return {
      status: "invalid",
      reason: "Saved workload draft was corrupted and could not be parsed.",
    };
  }
}

export function saveWorkloadsToStorage(
  workloads: WorkloadItem[],
  storage: Storage | null | undefined = typeof window !== "undefined"
    ? window.localStorage
    : undefined,
): StoredWorkloadDraft | null {
  if (!storage) {
    return null;
  }

  const parsedPortfolio = WorkloadPortfolioSchema.safeParse(workloads);
  if (!parsedPortfolio.success) {
    return null;
  }

  const draft: StoredWorkloadDraft = {
    version: 1,
    updatedAt: new Date().toISOString(),
    workloads: parsedPortfolio.data,
  };

  try {
    storage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(draft));
    return draft;
  } catch {
    return null;
  }
}

export function clearWorkloadsStorage(
  storage: Storage | null | undefined = typeof window !== "undefined"
    ? window.localStorage
    : undefined,
): boolean {
  if (!storage) {
    return false;
  }

  try {
    storage.removeItem(WORKLOAD_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
