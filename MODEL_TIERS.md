# ModelMint — Task-Specific Model Capability & Quality Tiers

**Date checked:** `2026-12-14`  
**Capability Bands:** `basic` | `standard` | `high` | `frontier` | `unverified`

---

## 1. Methodology & Rules

1. **Task-Separated Evaluation**: Model suitability is evaluated independently across six distinct workload categories (`chat`, `classification_extraction`, `summarization`, `code_generation`, `rag_qa`, `agentic_multistep`). Strength in one task never guarantees suitability in another.
2. **Price Independence**: Token pricing and catalog groupings (`flagship`, `mid-tier`, `economical`) **never** determine quality tier placement.
3. **Strict Evidence Standard**: Placements rely solely on genuine public benchmarks (`LiveBench 2.0`, `Terminal-Bench 4.0/4.1`, `Artificial Analysis`) or official provider model/system cards observed on `2026-12-14`. No numerical scores are invented.
4. **Honest `unverified` & Exclusion Policy**:
   - Any `(model, task)` pair lacking adequate direct evidence is labeled **`unverified`** and marked **`eligibleForRecommendation: false`**.
   - All `deprecated` entries (`gemini-2.5-pro`, `meta-llama/Llama-3.3-70B-Instruct-Turbo`, `deepseek-ai/DeepSeek-V4-Pro-0813`) and entries lacking verified standard pricing (`meta-llama/Llama-3.1-8B-Instruct`) are **`eligibleForRecommendation: false`**.
   - **How the Deterministic Engine Uses This File (Day 3)**: Before ranking models by cost, the engine will filter strictly to `lifecycle.status IN ('active', 'preview')` (with preview flagged), `pricing.verificationStatus === 'verified'`, and `placement.eligibleForRecommendation === true && band >= userQualityRequirement`.

---

## 2. Task-Specific Tier Tables

### Task 1 — Chat & General Instruction Following (`chat`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | High | [LiveBench 2.0](https://livebench.ai/) (`2026-12-14`); [OpenAI Models](https://developers.openai.com/api/docs/models) | Scores ~`85.0` overall on LiveBench 2.0 (`90.1` reasoning) and serves as OpenAI's frontier general/research model. | Highest cost (`$8.00`/`$40.00` per 1M); reasoning effort adds latency. |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | High | [LiveBench 2.0](https://livebench.ai/) (`2026-12-14`); [OpenAI Models](https://developers.openai.com/api/docs/models) | Scores ~`80.3` overall on LiveBench 2.0 (`90.6` reasoning) at ~4x lower token cost than Astra. | Slightly lower ceiling than Astra on edge multimodal/research synthesis. |
| `gpt-6-luna` | OpenAI | `standard` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Documented by OpenAI for cost-sensitive, high-volume conversational and writing tasks. | Lacks published LiveBench 2.0 score here; not suited for deep frontier reasoning. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview); [Artificial Analysis](https://artificialanalysis.ai/) (`2026-09`) | Flagship Claude 5.5 release (Sept 2026) with adaptive thinking and top-tier Artificial Analysis Intelligence placement. | Higher token cost (`$4.00`/`$20.00`) and thinking-token overhead on simple chat. |
| `claude-sonnet-5-5` | Anthropic | `high` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Positioned as Anthropic's daily-driver workhorse balancing strong instruction adherence and adaptive thinking. | Costs 2x/20x Haiku 5.5 on simple conversational traffic. |
| `claude-haiku-5-5` | Anthropic | `standard` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Fast lightweight tier; independent evals note strong short-turn instruction performance at higher effort settings. | Input price escalates 5x above `100K` prompt tokens; lower deep-reasoning ceiling. |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Google's frontier Gemini 3.x reasoning tier (defaults to high thinking depth). | **Preview** stability status; higher latency and cost above `200K` tokens. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | High-performance Flash workhorse with configurable thinking levels and `1M` context. | Promotional rate expires `2026-12-31` (`2x` increase on `2027-01-01`). |
| `gemini-3.5-flash-lite` | Google | `basic` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Engineered for ultra-low-latency, high-throughput lightweight responses. | Narrower complex-reasoning depth than 3.8 Flash or 3.1 Pro. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Frontier 1T-MoE (`52B` active) generalist unifying chat, reasoning, and instruction following. | Fewer third-party general-chat leaderboard citations observed than OpenAI/Anthropic. |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | 119B MoE (Apache 2.0) unifying Instruct + Magistral reasoning with configurable thinking toggle. | No prompt caching support on Mistral API (`null`). |
| `ministral-8b-2512` | Mistral | `basic` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Edge-scale `8.4B` LM (`Apache 2.0`) designed for lightweight daily conversational & structured tasks. | Sub-10B capacity limits complex multi-constraint chat accuracy. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | DeepSeek's flagship reasoning/chat model supporting both thinking and non-thinking modes. | Peak UTC hours double token cost; no vision support. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | High-throughput V4.1 Flash tier supporting thinking/non-thinking modes and multimodal inputs. | Peak UTC hours double cost; independent chat leaderboard score not verified here. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models); [HF Model Card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) | Same DeepSeek-V4.1-Flash (MIT) architecture served via Together AI serverless. | Hosted throughput/latency varies vs. native DeepSeek API; no batch discount. |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Dense `9B` multimodal model (`262K` context) listed on Together AI, but task-level chat benchmark evidence not yet verified. | Excluded from recommendations until evaluated. |

---

### Task 2 — Classification & Structured Extraction (`classification_extraction`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Handles ambiguous, multi-modal, or heavily nested schema extraction. | Severe over-provisioning for routine classification (`$8.00`/`$40.00`). |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Strong structured reasoning for nuanced multi-label classification. | Higher cost than Luna for deterministic routing/tagging. |
| `gpt-6-luna` | OpenAI | `standard` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Built specifically for high-volume extraction, tagging, and rapid structured responses. | Complex edge-case taxonomies still require validation evals. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Maximum precision on dense legal/financial extraction schemas. | Expensive for high-volume classification. |
| `claude-sonnet-5-5` | Anthropic | `high` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Strong structured extraction and reliable schema adherence. | Overkill when Haiku 5.5 meets accuracy floor. |
| `claude-haiku-5-5` | Anthropic | `standard` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Explicitly optimized for high-throughput classification, routing, and extraction; tracks mid-tier models on one-shot prompts. | Price jumps 5x if total prompt (incl. cached schema) exceeds `100K` tokens. |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | High-reasoning extraction over complex, noisy multimodal documents. | Preview model; high latency/cost for bulk classification. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Strong speed/accuracy balance for complex structured JSON outputs. | Standard rate doubles on `2027-01-01`. |
| `gemini-3.5-flash-lite` | Google | `standard` | Yes | High | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Explicitly documented for high-volume structured data extraction, classification, and document parsing. | Less suited for ambiguous multi-step inference during extraction. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Strong instruction & JSON adherence across complex domain documents. | Over-provisioned for simple binary/multi-class tagging. |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Fast MoE architecture with strong multilingual extraction & JSON support. | No prompt caching on Mistral API. |
| `ministral-8b-2512` | Mistral | `basic` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Documented native JSON output and lightweight classification capability. | Compact `8.4B` capacity; requires evals on complex nested schemas. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | Supports JSON Output and deep reasoning for hard extraction cases. | Peak-hour cost and lack of Batch API limit bulk offline extraction savings. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | Supports JSON Output + `64`-token prefix caching for repeated classification system prompts. | No Batch API; vision extraction requires multimodal verification. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models); [HF Model Card](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) | Same DeepSeek-V4.1-Flash weights supporting structured JSON output at `$0.30`/`$1.20` + `$0.006` cached. | No Together batch discount (`0%`). |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Task-specific extraction/JSON reliability evidence not yet verified. | Excluded from recommendations. |

---

### Task 3 — Summarization (`summarization`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` context handles dense multi-document synthesis & audio/video summarization. | Cost-prohibitive for routine single-doc summaries. |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` context and strong structured writing quality. | 20x cost of Luna for short summaries. |
| `gpt-6-luna` | OpenAI | `standard` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` context optimized explicitly for document summarization at `$0.10`/`$0.50`. | Subtle cross-document nuance may favor Sol/Astra. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `1M` context for high-stakes executive and technical synthesis. | Highest Anthropic cost tier. |
| `claude-sonnet-5-5` | Anthropic | `high` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `1M` context and strong faithful prose compression. | Costs more than Haiku 5.5 on short inputs. |
| `claude-haiku-5-5` | Anthropic | `standard` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Economical summarization up to `100K` tokens (`$0.10`/`$0.50`). | Prompts `> 100K` trigger 5x price tier (`$0.50`/`$2.50`). |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context for dense, contradictory multi-document synthesis. | Preview status; `>200K` escalates to `$4.00`/`$18.00`. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context with flat token pricing across full window (`<=2026-12-31` intro). | `2x` price step-up on `2027-01-01`. |
| `gemini-3.5-flash-lite` | Google | `basic` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context for fast, low-cost bulk summarization. | Lower synthesis depth on complex multi-source briefs. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `1M` context with strong legal/financial document synthesis. | Higher output cost (`$2.10`) than Small 4 (`$0.60`). |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `256K` context (`262,144`) and multilingual summarization at `$0.15`/`$0.60`. | Context capped at `262K`; no caching. |
| `ministral-8b-2512` | Mistral | `basic` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `256K` context compact summarizer (`$0.15`/`$0.15`). | Compact `8.4B` parameters limit deep analytical synthesis. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | `1M` context + `384K` max output for long-form synthesis. | Peak UTC pricing & no Batch API. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | `1M` context high-throughput summarizer with KV caching. | No Batch API. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models) (`2026-12-14`) | `1M` context serverless summarization with automatic prefix cache discounts. | No Together batch discount (`0%`). |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Summarization faithfulness benchmarks not yet verified. | Excluded from recommendations. |

---

### Task 4 — Code Generation & Software Engineering (`code_generation`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | High | [LiveBench 2.0](https://livebench.ai/) (`2026-12-14`); [OpenAI](https://developers.openai.com/api/docs/models) | Scores ~`89.1` LiveBench 2.0 coding and leads OpenAI on Terminal-Bench 4.1 & bug localization. | High cost (`$8.00`/`$40.00`) and latency under `xhigh`/`max` reasoning effort. |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | High | [LiveBench 2.0](https://livebench.ai/) (`2026-12-14`); [OpenAI](https://developers.openai.com/api/docs/models) | Scores ~`83.7` LiveBench 2.0 coding at ~4x lower token cost than Astra. | Less consistent than Astra on complex multi-file debugging. |
| `gpt-6-luna` | OpenAI | `unverified` | **No** | `unverified` | `—` | No published coding benchmark observed for `gpt-6-luna` in verified sources. | Excluded from `code_generation` recommendations until benchmarked. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-09`) | Leads Anthropic lineup on Terminal-Bench 4.0 and large-repository architectural refactors. | Highest Anthropic cost (`$4.00`/`$20.00`). |
| `claude-sonnet-5-5` | Anthropic | `frontier` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Achieved `70.6%` on Terminal-Bench 4.0 (within ~2 points of Opus 5.5) and top Coding Agent Index placement. | Output-heavy code generation costs `$10.00`/1M output. |
| `claude-haiku-5-5` | Anthropic | `standard` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Strong on targeted one-shot edits/completions; weaker on long multi-turn repository debugging. | Not suitable as a primary multi-file autonomous coder. |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Built for repository-level comprehension (`1M` ctx) and deep edge-case bug fixes. | Preview status; slower latency. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Strong coding benchmarks (incl. Terminal-Bench) with Flash speed for real-time IDE workflows. | `2027-01-01` price step-up. |
| `gemini-3.5-flash-lite` | Google | `basic` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Suitable only for narrow syntax transforms, single-function snippets, or scripted patches. | Must not be recommended for `standard+` or `high+` code gen. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Competitive coding-agent performance (`DeepSWE`) and repository understanding. | Fewer independent cross-suite comparisons than Claude/GPT-6. |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models); [HF](https://huggingface.co/mistralai) (`2026-12-14`) | Incorporates Devstral coding capabilities with configurable thinking mode. | Lower ceiling than Large 4 on sprawling multi-file refactors. |
| `ministral-8b-2512` | Mistral | `unverified` | **No** | `unverified` | `—` | Positioned for edge/general vision-text tasks; insufficient independent coding benchmark evidence. | Excluded from `code_generation` recommendations. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | Built for heavy coding & reasoning with `1M` context and `384K` output limit. | No Batch API; Peak UTC pricing doubles cost. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing); [HF](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) (`2026-12-14`) | Designed for interactive debugging and multi-file code generation with high throughput. | Independent SWE/LiveBench parity vs. Sonnet 5.5 unconfirmed. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models); [HF](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) (`2026-12-14`) | Same MIT open-weight V4.1 Flash coding model hosted on Together AI. | No batch discount. |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Insufficient verified coding benchmark evidence here. | Excluded from recommendations. |

---

### Task 5 — RAG & Long-Context Q&A (`rag_qa`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` ctx (`922K` in) handles massive noisy retrieval contexts & multimodal RAG. | Prompts `>272K` double input price (`$16.00`/1M). |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` ctx (`922K` in) with `$0.10` cached input for repeated RAG corpora. | Verify `>272K` pricing tier before massive single-prompt RAG. |
| `gpt-6-luna` | OpenAI | `standard` | Yes | Medium | [OpenAI Models](https://developers.openai.com/api/docs/models) (`2026-12-14`) | `1.05M` ctx and `$0.01` cached input for high-volume Q&A over clean chunks. | Complex conflicting retrieved evidence favors Sol/Astra. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `1M` context with `$0.20` cached reads for complex grounded synthesis. | Expensive for simple factual lookups. |
| `claude-sonnet-5-5` | Anthropic | `high` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `1M` context with `$0.10` cached reads and `512`-token minimum prefix. | Higher cost than Haiku 5.5 for straightforward retrieval Q&A. |
| `claude-haiku-5-5` | Anthropic | `standard` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `1M` context, `$0.01` cached read (`<=100K`). | Prompts `>100K` (including cached corpus) jump 5x (`$0.50` in / `$0.05` read). |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context built for synthesizing conflicting technical/financial retrieval sets. | Preview model; `>200K` doubles input to `$4.00`/1M. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context needle-in-haystack retrieval with flat pricing across the window. | Per-model cache rates unverified (`null`); price doubles `2027-01-01`. |
| `gemini-3.5-flash-lite` | Google | `standard` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | `1M` context optimized for chunk screening and fast RAG lookups. | Less suited for complex multi-hop reasoning across noisy chunks. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `1M` context with `$0.07` cached input for enterprise document Q&A. | `+10%` EU/US regional surcharge if strict locality required. |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `262K` context (`256K`) for standard chunked RAG Q&A. | No prompt caching support (`null`); capped at `262K`. |
| `ministral-8b-2512` | Mistral | `basic` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | `262K` context compact edge RAG lookup. | No prompt caching (`null`); smaller parameter capacity on multi-hop Q&A. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | `1M` context + `64`-token automatic KV cache (`$0.044` peak / `$0.022` off-peak hit). | Text-only (no vision/PDF image RAG); Peak UTC `2x` rate. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | `1M` context + multimodal vision + `$0.006` peak / `$0.003` off-peak KV cache hit. | Peak UTC `2x` rate; no Batch API. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models) (`2026-12-14`) | `1M` context + `$0.006` cached input on Together AI serverless. | US-only routing adds `1.25x`. |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Long-context RAG recall benchmarks not yet verified. | Excluded from recommendations. |

---

### Task 6 — Agentic & Multi-Step Workflows (`agentic_multistep`)

| Model ID | Provider | Band | Eligible? | Confidence | Evidence Source & Date/Version | Justification | Limitations & Trade-Offs |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| `gpt-6.3-astra` | OpenAI | `frontier` | Yes | High | [LiveBench 2.0](https://livebench.ai/); [OpenAI](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Scores ~`96.6` LiveBench 2.0 browser use and supports 24h persistent agentic workflows. | High token cost when long agent histories accumulate. |
| `gpt-6.2-sol` | OpenAI | `high` | Yes | High | [LiveBench 2.0](https://livebench.ai/); [OpenAI](https://developers.openai.com/api/docs/models) (`2026-12-14`) | Built for everyday multi-step agentic tool execution (`$0.52` avg/task vs Astra `$2.75` on LiveBench 2.0). | Lower ceiling on maximally ambiguous long-horizon planning. |
| `gpt-6-luna` | OpenAI | `unverified` | **No** | `unverified` | `—` | No multi-step agentic benchmark verification observed. | Excluded from `agentic_multistep` recommendations. |
| `claude-opus-5-5` | Anthropic | `frontier` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-09`) | Premier Anthropic orchestrator for long-horizon multi-step tool chains and adaptive thinking. | Highest Anthropic cost (`$4.00`/`$20.00`). |
| `claude-sonnet-5-5` | Anthropic | `frontier` | Yes | High | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | `70.6%` Terminal-Bench 4.0 and top Coding Agent Index score with native adaptive thinking before tool calls. | Output-heavy multi-turn agent loops incur `$10.00`/1M output. |
| `claude-haiku-5-5` | Anthropic | `basic` | Yes | Medium | [Anthropic Models](https://platform.claude.com/docs/en/about-claude/models/overview) (`2026-12-14`) | Effective only for simple single-step tool calls or fast subagent routing. | Not suitable for complex multi-step planning or error recovery. |
| `gemini-3.1-pro-preview` | Google | `frontier` | Yes *(Preview)* | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Designed as master planner/orchestrator with parallel tool calls and high thinking default. | Preview stability; higher latency per step. |
| `gemini-3.8-flash` | Google | `high` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Balanced agent runtime supporting tool orchestration & low-latency multi-step loops. | `2027-01-01` price step-up. |
| `gemini-3.5-flash-lite` | Google | `basic` | Yes | Medium | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) (`2026-12-14`) | Documented explicitly for parallel tool-call subagent delegation under a master orchestrator. | Requires higher-tier orchestrator for complex multi-step planning. |
| `mistral-large-4` | Mistral | `high` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Documented for multi-step agentic workflows (`DeepSWE` / `AutomationBench`). | Fewer cross-suite agentic comparisons observed. |
| `mistral-small-2603` | Mistral | `standard` | Yes | Medium | [Mistral Models](https://docs.mistral.ai/getting-started/models) (`2026-12-14`) | Unifies Devstral agentic coding & native tool/function calling. | Context capped at `262K`; no caching for long agent histories. |
| `ministral-8b-2512` | Mistral | `unverified` | **No** | `unverified` | `—` | Edge tool-calling supported, but multi-step planning reliability is unverified. | Excluded from `agentic_multistep` recommendations. |
| `deepseek-v4-pro` | DeepSeek | `high` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) (`2026-12-14`) | Supports tool/function calls and thinking mode with `1M` context. | Concurrency limit `500` (vs `2,500` on Flash); no vision. |
| `deepseek-flash` | DeepSeek | `standard` | Yes | Medium | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing); [HF](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) (`2026-12-14`) | Supports tool calls, multimodal inputs, and high concurrency (`2,500`) for agent loops. | Independent multi-step agent failure-recovery rate unverified. |
| `deepseek-ai/DeepSeek-V4.1-Flash` | Together AI | `standard` | Yes | Medium | [Together Serverless](https://docs.together.ai/docs/serverless-models); [HF](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash) (`2026-12-14`) | Hosted V4.1 Flash (MIT) supporting function calling & agentic loops. | No batch discount (`0%`). |
| `Qwen/Qwen3.5-9B` | Together AI | `unverified` | **No** | `unverified` | `—` | Multi-step agentic evaluation evidence not yet verified. | Excluded from recommendations. |

---

## 3. Excluded Models (Ineligible for Recommendations)

| Model ID | Provider | Status | Reason Excluded |
| :--- | :--- | :---: | :--- |
| `meta-llama/Llama-3.1-8B-Instruct` | Together AI | `active` *(unpriced)* | Standard serverless pricing unverified on primary Together AI docs (`null`). |
| `gemini-2.5-pro` | Google | `deprecated` | Deprecated; historical primary pricing unavailable (`null`). |
| `meta-llama/Llama-3.3-70B-Instruct-Turbo` | Together AI | `deprecated` | Serverless Turbo endpoint transitioning toward dedicated hosting. |
| `deepseek-ai/DeepSeek-V4-Pro-0813` | Together AI | `deprecated` | Transitioned off multi-tenant serverless; primary price conflict (`null`). |
