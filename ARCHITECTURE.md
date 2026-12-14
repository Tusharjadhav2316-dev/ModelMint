# ModelMint — Architecture Overview

> **Status:** Day 2, Task 1 (`2026-12-14`). Database migrations, RLS, hardened budget RPCs, and Next.js Supabase wrappers are implemented; cloud migration execution and later Day 2–5 features remain pending.

---

## 1. Product Overview

**ModelMint** is an LLM Cost Intelligence Platform that helps developers, founders, and engineering teams measure current LLM API spending, enforce task-specific model quality requirements, and identify deterministic cost optimizations across providers.

---

## 2. Approved Technology Stack

| Layer | Technology | Status |
| :--- | :--- | :--- |
| Framework | Next.js 16 (`16.5.1`, App Router, `src/` directory) | **Implemented** |
| UI & Styling | React 19, TypeScript, Tailwind CSS v4, CSS variables | **Implemented** |
| Icons & Typography | `lucide-react`, `next/font/local` (`Plus Jakarta Sans`, `JetBrains Mono`) | **Implemented** |
| Testing & Linting | Vitest, React Testing Library, ESLint (`eslint-config-next`) | **Implemented** |
| Database & Validation | Supabase PostgreSQL (`@supabase/supabase-js`, `zod`, `server-only`, SQL migrations + RLS + atomic RPCs) | **Schema & Wrappers Implemented (Cloud Apply Pending)** |
| Forms & Local State | React Hook Form, `localStorage` persistence | Planned (Day 2 Task 2+) |
| AI Intake | Google Gemini API (server-side structured JSON extraction) | Planned (Day 2) |
| Rate Limiting & Security | Upstash Redis, Cloudflare Turnstile | Planned (Day 2/4) |
| Charts & Email | Recharts (lazy-loaded), Resend transactional email | Planned (Day 3/4) |
| Hosting & CI | Vercel, GitHub Actions (`lint`, `typecheck`, `vitest`) | Planned (Day 4) |

---

## 3. Initial Architecture & Application Routes

| Route | Purpose | Current Status |
| :--- | :--- | :--- |
| `/` | Server-rendered landing page with smoky 3D CSS hero visual | **Implemented (Day 1)** |
| `/analyze` | Interactive workload builder, AI intake review, and results dashboard | **Placeholder Shell (Day 1)** — full intake & engine in Days 2–3 |
| `/r/[slug]` | Consent-gated public shareable report + dynamic Open Graph image | Planned (Day 4) |
| `/api/extract` | Server-side Gemini extraction with atomic daily budget guard | Planned (Day 2) |
| `/api/reports` | Independent idempotent public report creation | Planned (Day 4) |
| `/api/leads` | Optional idempotent lead capture + Resend email delivery | Planned (Day 4) |
| `/api/alerts` | Honest price-drop alert subscription | Planned (Day 4) |
| `/api/health` | Runtime capability & catalog version check | Planned (Day 4) |

---

## 4. Frontend / Backend Separation

- **Server Components by Default**: `/` and `/analyze` (placeholder) render on the server without unnecessary client JavaScript or heavy WebGL/Three.js bundles.
- **Pure Client / Engine Separation (Planned)**: The deterministic cost engine (`src/lib/cost-engine/`) will be pure TypeScript with zero React, DOM, or database dependencies so it runs identically in the browser for instant interactive previews and on the server inside `POST /api/reports` for authoritative persistence.
- **Strict Secret Boundary**: All third-party credentials (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`) remain strictly server-side with no `NEXT_PUBLIC_` exposure.

---

## 5. Why Cost Calculations Are Deterministic (Not AI-Generated)

ModelMint restricts the Gemini API strictly to **unstructured-to-structured workload extraction** (followed by mandatory human review). All pricing, routing, caching, batching, and savings calculations will be executed deterministically in TypeScript because:

1. **Mathematical Auditability**: Exact arithmetic guarantees non-overlapping marginal savings and preserves the accounting invariant ($\text{Baseline} - \text{Optimized} \equiv \sum \text{Marginal Levers}$).
2. **Quality-Floor Enforcement**: Eligibility filtering against cited capability bands cannot be left to stochastic generation that might hallucinate prices or recommend underpowered models.
3. **Resilience & Zero Latency**: Users can calculate, explore, and adjust workloads even if AI intake is unavailable or rate-limited.

---

## 6. Initial Security and Privacy Principles

- **Environment Hygiene**: `.env.example` contains placeholders only; `.env*` files are excluded via `.gitignore`.
- **Public/Private Data Separation (Planned)**: Public report snapshots (`reports`) and private contact details (`leads`) will reside in separate Supabase tables with RLS locked down to server `service_role` access only.
- **Consent & Optional Email (Planned)**: Cost results display immediately after workload confirmation; creating a public `/r/[slug]` link requires explicit user consent and never requires an email address.
- **Atomic Daily AI Cap (Planned)**: AI extraction will enforce an internal \$3.50/day ceiling (<\$5/day maximum) via atomic PostgreSQL reservation/settlement RPCs.

---

## 7. Future Implementation Phases

- **Day 2 (2026-12-14)**: Supabase schema & atomic budget RPCs, 18+ verified models across 6 providers (including Together AI), manual multi-workload form (`localStorage`), and Gemini plain-English extraction with review gate.
- **Day 3 (2026-12-15)**: Quality-gated deterministic cost engine, exhaustive unit/invariant tests, and immediate results dashboard (verified savings separated from illustrative Meterline scenario).
- **Day 4 (2026-12-16)**: Consent-gated public reports, dynamic OG/Twitter cards, optional lead capture & Resend delivery, GitHub Actions CI, Vercel deployment, and core documentation.
- **Day 5 (2026-12-17)**: Final regression audit, Mobile Lighthouse verification ($\ge$85 Perf / $\ge$90 A11y / $\ge$90 BP), `RETRO.md`, screenshots, demo video, and submission.
