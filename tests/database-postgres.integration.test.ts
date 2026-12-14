// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";

/**
 * Reproducible real PostgreSQL integration tests for migrations, RLS,
 * concurrency, duplicate reservations, settlement overruns, expiry,
 * and regression coverage for SQL security review findings 1–8.
 *
 * These tests are explicitly skipped (pending) until TEST_DATABASE_URL
 * points to a real PostgreSQL / Supabase Postgres test database.
 * Unit tests in tests/database-foundation.test.ts must NEVER be treated
 * as a substitute for this live PostgreSQL suite.
 */
const TEST_DB_URL = process.env.TEST_DATABASE_URL?.trim();

function makeSnapshot(extra?: Record<string, unknown>) {
  return {
    schemaVersion: "1.0",
    catalogVersion: "2026-12-14",
    generatedAt: "2026-12-14T14:30:00.000Z",
    summary: {
      currentMonthlyUsd: 1800,
      verifiedOptimizedMonthlyUsd: 900,
      verifiedMonthlySavingsUsd: 900,
      verifiedSavingsPct: 50,
      illustrativeMeterlineMonthlyUsd: 720,
      illustrativeMeterlineSavingsUsd: 180,
      ctaTier: "standard",
    },
    assumptions: {
      routingSplitSource: "Default documented split",
      cachingHitRateAssumption: "85% warm hit rate",
      batchTurnaroundNote: "24h batch turnaround",
      meterlineDiscountDisclaimer: "Illustrative 20% assumption only.",
    },
    workloads: [
      {
        label: "Classifier",
        taskType: "classification",
        qualityRequirement: "standard",
        monthlyRequests: 500000,
        avgInputTokens: 400,
        avgOutputTokens: 20,
        repeatedPrefixPct: 50,
        batchEligiblePct: 20,
        currentModelName: "Model A",
        currentProvider: "openai",
        recommendedModelName: "Model B",
        recommendedProvider: "openai",
        currentMonthlyUsd: 1800,
        verifiedOptimizedMonthlyUsd: 900,
        verifiedSavingsUsd: 900,
        downgradeDeltaUsd: 700,
        routingDeltaUsd: 100,
        cachingDeltaUsd: 60,
        batchDeltaUsd: 40,
        topOptions: [
          {
            modelName: "Model B",
            provider: "openai",
            monthlyUsd: 900,
            qualityBand: "standard",
            tradeoffNote: "Matches standard band at half cost.",
          },
        ],
      },
    ],
    ...extra,
  };
}

describe.skipIf(!TEST_DB_URL)(
  "PostgreSQL migrations, RLS, concurrency, and budget lifecycle integration",
  () => {
    let pool: Pool;

    beforeAll(async () => {
      pool = new Pool({ connectionString: TEST_DB_URL });

      // Finding 1 regression: test-only role bootstrap isolated from cloud migrations
      await pool.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
            CREATE ROLE anon NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
            CREATE ROLE service_role NOLOGIN BYPASSRLS;
          END IF;
        END
        $$;
      `);

      const migrationsDir = path.resolve(
        process.cwd(),
        "supabase",
        "migrations"
      );
      const files = [
        "202612140001_initial_schema.sql",
        "202612140002_rls_policies.sql",
        "202612140003_budget_functions.sql",
      ];

      for (const file of files) {
        const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
        await pool.query(sql);
      }

      await pool.query(
        "TRUNCATE public.leads, public.reports, public.llm_usage, public.llm_budget_reservations, public.llm_daily_budget_state CASCADE;"
      );
    });

    afterAll(async () => {
      if (pool) {
        await pool.end();
      }
    });

    it("enforces nested allowlist, string/USD bounds, atomic idempotency & timestamp alignment", async () => {
      const idempotencyKey = crypto.randomUUID();
      const slug = `rpt_${crypto.randomBytes(8).toString("hex")}`;

      // Unknown top-level key rejected
      await expect(
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [
            slug,
            JSON.stringify(makeSnapshot({ email: "leak@example.com" })),
            "2026-12-14",
            idempotencyKey,
          ]
        )
      ).rejects.toThrow();

      // Finding 3 regression: whitespace strings and negative USD totals rejected at DB boundary
      const badWhitespace = makeSnapshot();
      badWhitespace.assumptions.routingSplitSource = "   ";
      await expect(
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [slug, JSON.stringify(badWhitespace), "2026-12-14", idempotencyKey]
        )
      ).rejects.toThrow();

      const badNegative = makeSnapshot();
      badNegative.workloads[0].topOptions[0].monthlyUsd = -10;
      await expect(
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [slug, JSON.stringify(badNegative), "2026-12-14", idempotencyKey]
        )
      ).rejects.toThrow();

      // Finding 2 regression: concurrent identical idempotency_key calls never crash with 23505
      const snapshotJson = JSON.stringify(makeSnapshot());
      const [r1, r2] = await Promise.all([
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [slug, snapshotJson, "2026-12-14", idempotencyKey]
        ),
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [slug, snapshotJson, "2026-12-14", idempotencyKey]
        ),
      ]);

      const replayFlags = [r1.rows[0].replayed, r2.rows[0].replayed].sort();
      expect(replayFlags).toEqual([false, true]);
      expect(r1.rows[0].slug).toBe(slug);
      expect(r2.rows[0].slug).toBe(slug);

      // Finding 8 regression: exact 90-day alignment from captured transaction timestamp
      const diffCheck = await pool.query(
        "SELECT (expires_at - created_at) = interval '90 days' AS exact_ttl FROM public.reports WHERE slug = $1",
        [slug]
      );
      expect(diffCheck.rows[0].exact_ttl).toBe(true);

      // Finding 2 regression: reusing idempotency_key with a different payload must fail
      const alteredSnapshot = makeSnapshot();
      alteredSnapshot.summary.currentMonthlyUsd = 9999;
      await expect(
        pool.query(
          "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
          [slug, JSON.stringify(alteredSnapshot), "2026-12-14", idempotencyKey]
        )
      ).rejects.toThrow();
    });

    it("enforces RLS, column-level grants, and strengthened leads email check", async () => {
      const publishedSlug = `pub_${crypto.randomBytes(8).toString("hex")}`;
      const expiredSlug = `exp_${crypto.randomBytes(8).toString("hex")}`;
      const deletedSlug = `del_${crypto.randomBytes(8).toString("hex")}`;

      await pool.query(
        "SELECT * FROM public.publish_public_report($1, $2::jsonb, $3, now(), $4, 90)",
        [
          publishedSlug,
          JSON.stringify(makeSnapshot()),
          "2026-12-14",
          crypto.randomUUID(),
        ]
      );

      await pool.query(
        `INSERT INTO public.reports (slug, public_snapshot, is_published, consent_accepted_at, catalog_version, idempotency_key, created_at, expires_at)
         VALUES ($1, $2::jsonb, true, now() - interval '10 days', '2026-12-14', $3, now() - interval '10 days', now() - interval '1 day')`,
        [expiredSlug, JSON.stringify(makeSnapshot()), crypto.randomUUID()]
      );

      await pool.query(
        `INSERT INTO public.reports (slug, public_snapshot, is_published, consent_accepted_at, catalog_version, idempotency_key, deleted_at)
         VALUES ($1, $2::jsonb, true, now(), '2026-12-14', $3, now())`,
        [deletedSlug, JSON.stringify(makeSnapshot()), crypto.randomUUID()]
      );

      // Finding 6 regression: malformed emails rejected at DB constraint level
      await expect(
        pool.query(
          `INSERT INTO public.leads (idempotency_key, email, intent, consent)
           VALUES ($1, 'ab@', 'report_email', true)`,
          [crypto.randomUUID()]
        )
      ).rejects.toThrow();

      await expect(
        pool.query(
          `INSERT INTO public.leads (idempotency_key, email, intent, consent)
           VALUES ($1, 'user@domainwithoutdot', 'report_email', true)`,
          [crypto.randomUUID()]
        )
      ).rejects.toThrow();

      await pool.query(
        `INSERT INTO public.leads (idempotency_key, email, intent, consent)
         VALUES ($1, 'private@example.com', 'report_email', true)`,
        [crypto.randomUUID()]
      );

      for (const role of ["anon", "authenticated"] as const) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await client.query(`SET LOCAL ROLE ${role}`);

          // Explicit allowed column select succeeds on published non-expired/non-deleted row
          const visible = await client.query(
            "SELECT id, slug, public_snapshot, created_at, expires_at FROM public.reports WHERE slug = $1",
            [publishedSlug]
          );
          expect(visible.rowCount).toBe(1);

          // Finding 5 regression: SELECT * blocked by column-level grant
          await expect(
            client.query("SELECT * FROM public.reports WHERE slug = $1", [
              publishedSlug,
            ])
          ).rejects.toThrow();

          const expired = await client.query(
            "SELECT id FROM public.reports WHERE slug = $1",
            [expiredSlug]
          );
          expect(expired.rowCount).toBe(0);

          const deleted = await client.query(
            "SELECT id FROM public.reports WHERE slug = $1",
            [deletedSlug]
          );
          expect(deleted.rowCount).toBe(0);

          await expect(
            client.query("SELECT email FROM public.leads")
          ).rejects.toThrow();
          await expect(
            client.query("SELECT * FROM public.llm_usage")
          ).rejects.toThrow();
          await expect(
            client.query("SELECT * FROM public.llm_budget_reservations")
          ).rejects.toThrow();
          await expect(
            client.query(
              "SELECT * FROM public.reserve_ai_budget('unauth-req', 0.1, 60, 'google', 'gemini-2.5-flash')"
            )
          ).rejects.toThrow();

          await client.query("ROLLBACK");
        } finally {
          client.release();
        }
      }
    });

    it("enforces $3.50/day cap under concurrency and handles cross-UTC-midnight duplicates", async () => {
      await pool.query(
        "TRUNCATE public.llm_usage, public.llm_budget_reservations, public.llm_daily_budget_state CASCADE;"
      );

      const requests = Array.from({ length: 10 }, (_, i) =>
        pool.query(
          "SELECT * FROM public.reserve_ai_budget($1, 0.50, 60, 'google', 'gemini-2.5-flash')",
          [`conc-req-${i}`]
        )
      );

      const results = await Promise.all(requests);
      const approved = results.filter((r) => r.rows[0].approved === true);
      const rejected = results.filter((r) => r.rows[0].approved === false);

      expect(approved).toHaveLength(7);
      expect(rejected).toHaveLength(3);
      expect(rejected[0].rows[0].code).toBe("DAILY_CAP_EXCEEDED");

      const usageCount = await pool.query(
        "SELECT count(*)::int AS cnt FROM public.llm_usage"
      );
      expect(usageCount.rows[0].cnt).toBe(7);

      const dup = await pool.query(
        "SELECT * FROM public.reserve_ai_budget('conc-req-0', 0.10, 60, 'google', 'gemini-2.5-flash')"
      );
      expect(dup.rows[0].approved).toBe(false);
      expect(dup.rows[0].code).toBe("DUPLICATE_REQUEST_ID");

      // Finding 4 regression: cross-UTC-midnight duplicate returns originating date & budget cleanly
      await pool.query(
        `INSERT INTO public.llm_budget_reservations (request_id, reservation_date, reserved_amount_usd, status, expires_at)
         VALUES ('yest-req', ((now() AT TIME ZONE 'UTC')::date - 1), 1.00, 'settled', now() - interval '1 hour')`
      );
      const crossDayDup = await pool.query(
        "SELECT * FROM public.reserve_ai_budget('yest-req', 0.10, 60, 'google', 'gemini-2.5-flash')"
      );
      expect(crossDayDup.rows[0].approved).toBe(false);
      expect(crossDayDup.rows[0].code).toBe("DUPLICATE_REQUEST_ID");
      expect(Number(crossDayDup.rows[0].remaining_daily_budget_usd)).toBeCloseTo(
        2.5,
        5
      );

      const settle1 = await pool.query(
        "SELECT * FROM public.settle_ai_budget('conc-req-0', 0.25, 1000, 400)"
      );
      expect(settle1.rows[0].settled).toBe(true);

      const settle2 = await pool.query(
        "SELECT * FROM public.settle_ai_budget('conc-req-0', 0.25, 1000, 400)"
      );
      expect(settle2.rows[0].settled).toBe(false);
      expect(settle2.rows[0].code).toBe("ALREADY_SETTLED");

      const rel = await pool.query(
        "SELECT * FROM public.release_ai_budget('conc-req-1')"
      );
      expect(rel.rows[0].released).toBe(true);

      // Finding 7 regression: ALREADY_RELEASED returns accurate non-zero daily total & remaining budget
      const settleReleased = await pool.query(
        "SELECT * FROM public.settle_ai_budget('conc-req-1', 0.10, 100, 50)"
      );
      expect(settleReleased.rows[0].settled).toBe(false);
      expect(settleReleased.rows[0].code).toBe("ALREADY_RELEASED");
      expect(Number(settleReleased.rows[0].daily_total_usd)).toBeGreaterThan(0);
      expect(
        Number(settleReleased.rows[0].remaining_daily_budget_usd)
      ).toBeGreaterThan(0);
    });

    it("handles expiry transitions with accurate telemetry and settlement overruns without clamping", async () => {
      await pool.query(
        "TRUNCATE public.llm_usage, public.llm_budget_reservations, public.llm_daily_budget_state CASCADE;"
      );

      await pool.query(
        "SELECT * FROM public.reserve_ai_budget('active-req', 1.00, 60, 'google', 'gemini-2.5-flash')"
      );
      await pool.query(
        "SELECT * FROM public.reserve_ai_budget('exp-req', 0.50, 10, 'google', 'gemini-2.5-flash')"
      );
      await pool.query(
        "UPDATE public.llm_budget_reservations SET expires_at = now() - interval '5 seconds' WHERE request_id = 'exp-req'"
      );
      const expiredCnt = await pool.query(
        "SELECT public.expire_ai_reservations() AS cnt"
      );
      expect(expiredCnt.rows[0].cnt).toBe(1);

      // Finding 7 regression: RESERVATION_EXPIRED returns accurate daily_total_usd (1.00) and remaining (2.50)
      const settleExpired = await pool.query(
        "SELECT * FROM public.settle_ai_budget('exp-req', 0.10, 100, 50)"
      );
      expect(settleExpired.rows[0].settled).toBe(false);
      expect(settleExpired.rows[0].code).toBe("RESERVATION_EXPIRED");
      expect(Number(settleExpired.rows[0].daily_total_usd)).toBeCloseTo(1.0, 5);
      expect(
        Number(settleExpired.rows[0].remaining_daily_budget_usd)
      ).toBeCloseTo(2.5, 5);

      // Overrun path: active 1.00 + reserve 2.40 + settle 2.80 = 3.80 > 3.50
      const rOver = await pool.query(
        "SELECT * FROM public.reserve_ai_budget('over-req', 2.40, 60, 'google', 'gemini-2.5-flash')"
      );
      expect(rOver.rows[0].approved).toBe(true);

      const sOver = await pool.query(
        "SELECT * FROM public.settle_ai_budget('over-req', 2.80, 9000, 3000)"
      );
      expect(sOver.rows[0].settled).toBe(false);
      expect(sOver.rows[0].code).toBe("SETTLEMENT_CAP_EXCEEDED");
      expect(Number(sOver.rows[0].actual_amount_usd)).toBeCloseTo(2.8, 5);

      const usageRow = await pool.query(
        "SELECT actual_cost_usd, status FROM public.llm_usage WHERE request_id = 'over-req'"
      );
      expect(Number(usageRow.rows[0].actual_cost_usd)).toBeCloseTo(2.8, 5);
      expect(usageRow.rows[0].status).toBe("failed_cap_exceeded");

      const blockedNext = await pool.query(
        "SELECT * FROM public.reserve_ai_budget('after-overrun', 0.01, 60, 'google', 'gemini-2.5-flash')"
      );
      expect(blockedNext.rows[0].approved).toBe(false);
      expect(blockedNext.rows[0].code).toBe("DAILY_CAP_EXCEEDED");
    });
  }
);
