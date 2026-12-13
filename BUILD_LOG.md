# ModelMint — Build Log

> **Schedule Note:** Implementation began on the night of **2026-12-13** against the **2026-12-17 11:59 PM IST** deadline. All entries record actual working dates, hours, and verified output only.

## Day 1 — 2026-12-13

**Hours worked:** 0.5 hours (~23:29–23:59 IST)

**Shipped today:**
- Initialized the Next.js 16 (`16.5.1`) TypeScript, App Router, Tailwind CSS v4, and ESLint project as `modelmint` in the workspace.
- Configured Vitest (`vitest.config.mts`), `@testing-library/react`, `jsdom`, and `lucide-react`, plus `lint`, `typecheck`, `test`, `test:run`, and `build` npm scripts.
- Implemented the official Jet Black (`#050505`), Smoke Grey (`#252525`), and Cherry Red (`#D7193F`) CSS-variable design system in `src/app/globals.css`, paired with self-hosted `Plus Jakarta Sans` and `JetBrains Mono` variable fonts via `next/font/local`.
- Built reusable UI primitives (`BrandMark`, `Button`/`ButtonLink`, `Badge`) and layout shell (`Navbar`, `Footer`), plus `src/app/icon.svg`.
- Built the responsive `/` landing page with a CSS-only 3D smoky floating cost-analysis preview (`HeroVisual`), problem statement, three-step workflow, planned feature roadmap cards, and final CTA, plus the honest `/analyze` Day 1 placeholder route.
- Added `.env.example`, hardened `.gitignore` (`!.env.example`), wrote `tests/smoke.test.tsx`, and created `ARCHITECTURE.md`.
- Verified `npm run lint`, `npm run typecheck`, `npm run test:run` (3/3 passing), `npm run build`, and HTTP 200 responses on `/` and `/analyze`, then created the official local commit on `main`.

**Learned:**
- `create-next-app` rejects workspace directory names containing uppercase characters (`LocalPilot`), so scaffolding into a lowercase `modelmint` directory and moving files to the root cleanly sets the package name without altering the workspace folder.
- Self-hosting `Plus Jakarta Sans` and `JetBrains Mono` via `@fontsource-variable` + `next/font/local` makes production builds immune to `fonts.googleapis.com` proxy/offline failures while avoiding external font network requests.
- `vitest@5` requires `@types/node@^22` (matching Node `v22.15.0`) and an ESM config (`vitest.config.mts`) to avoid CommonJS loader warnings.

**Stuck on:**
- Initial `npx create-next-app` inside the sandbox hit a `403 Forbidden` network proxy block, and `next/font/google` could not reach `fonts.googleapis.com`; resolved by scaffolding outside the sandbox and switching to `next/font/local`.
- Git's default Windows `schannel` TLS backend raised `SEC_E_UNTRUSTED_ROOT` against `github.com`; resolved cleanly by configuring the repo-local `http.sslBackend=openssl` (with full TLS verification intact) and pushing `main` to `https://github.com/Tusharjadhav2316-dev/ModelMint`.

**Tomorrow:**
- Provision Supabase project, apply `001_init.sql` (including hardened atomic AI budget RPCs), and configure Upstash Redis + Resend sender verification.
- Research and cite official pricing, caching, and batch documentation for all 6 providers (including Together AI) across 18+ models in `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
- Implement Feature 1 (multi-workload intake form with `localStorage` persistence) and Feature 2 (Gemini plain-English extraction with review gate and manual fallback), plus Day 2 automated tests.
