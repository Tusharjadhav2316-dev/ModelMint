import { MODEL_CATALOG, PRICING_RECORDS, PROVIDER_LIST } from "@/lib/catalog";
import type { TaskType } from "@/lib/types/catalog";
import type { QualityBand } from "@/lib/types/database";
import type {
  CatalogModelOption,
  CatalogProviderOption,
} from "@/lib/types/workload";

export const TASK_TYPE_OPTIONS: Array<{
  value: TaskType;
  label: string;
  description: string;
}> = [
  {
    value: "chat",
    label: "Chat & Instruction Following",
    description: "General assistants, multi-turn Q&A, and conversational UX.",
  },
  {
    value: "classification_extraction",
    label: "Classification & Structured Extraction",
    description: "Tagging, routing, entity extraction, and schema JSON output.",
  },
  {
    value: "summarization",
    label: "Summarization",
    description: "Document condensation, digests, and meeting notes.",
  },
  {
    value: "code_generation",
    label: "Code Generation",
    description: "Code synthesis, refactoring, debugging, and test generation.",
  },
  {
    value: "rag_qa",
    label: "RAG & Long-Context Q&A",
    description: "Grounded answers over retrieved passages and documents.",
  },
  {
    value: "agentic_multistep",
    label: "Agentic & Multi-Step",
    description: "Tool-calling orchestration, planning, and autonomous loops.",
  },
];

export const QUALITY_BAND_OPTIONS: Array<{
  value: QualityBand;
  label: string;
  shortNote: string;
}> = [
  {
    value: "basic",
    label: "Basic",
    shortNote: "Lightweight routing, compact tagging, simple text transforms.",
  },
  {
    value: "standard",
    label: "Standard",
    shortNote: "Reliable everyday production chat, extraction, and summaries.",
  },
  {
    value: "high",
    label: "High",
    shortNote: "Complex reasoning, nuanced coding, and multi-source synthesis.",
  },
  {
    value: "frontier",
    label: "Frontier",
    shortNote: "Highest verified capability ceiling; avoids lower-tier shifts.",
  },
];

export function getCatalogProviderOptions(): CatalogProviderOption[] {
  return PROVIDER_LIST.map((provider) => {
    const models: CatalogModelOption[] = MODEL_CATALOG.filter(
      (model) => model.provider === provider.id,
    ).map((model) => {
      const pricing = PRICING_RECORDS[model.pricingId];
      return {
        id: model.id,
        provider: model.provider,
        displayName: model.displayName,
        apiModelId: model.apiModelId,
        lifecycle: model.lifecycle,
        contextWindowTokens: model.contextWindowTokens,
        standardPricingVerified:
          model.verification.standardPricing === "verified" &&
          pricing?.standardVerificationState === "verified" &&
          pricing.standardRate.inputPer1M !== null &&
          pricing.standardRate.outputPer1M !== null,
        cacheState: pricing?.cache.state ?? model.verification.cachePricing,
        cacheSupported: pricing?.cache.supported ?? "unknown",
        batchState: pricing?.batch.state ?? model.verification.batchPricing,
        batchSupported: pricing?.batch.supported ?? "unknown",
        batchDiscountFraction: pricing?.batch.discountFraction ?? null,
      };
    });

    return {
      id: provider.id,
      displayName: provider.displayName,
      isThirdPartyHost: provider.isThirdPartyHost,
      exceptionNote: provider.activeCountExceptionNote,
      models,
    };
  });
}

export function getDefaultModelForProvider(
  providerId: CatalogProviderOption["id"],
): CatalogModelOption | undefined {
  const provider = getCatalogProviderOptions().find((p) => p.id === providerId);
  if (!provider) return undefined;

  return (
    provider.models.find(
      (m) => m.standardPricingVerified && m.lifecycle === "active",
    ) ?? provider.models.find((m) => m.standardPricingVerified)
  );
}
