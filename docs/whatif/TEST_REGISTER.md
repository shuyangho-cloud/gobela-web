# Test register

| Verification scope | Status | Evidence |
| --- | --- | --- |
| Stage D paired pathway | Passed in isolation | `tests/whatif/paired-preview.test.ts` sends two manually source-checked records into authenticated Worker ingestion, verifies readback, materialises two edges and one resource, checks duplicate suppression, and retrieves both citations through GoBela. One negative synthetic outcome is recorded through the owner-only WHAT IF endpoint and read back. A second identity and the GoBela bridge cannot see it. |
| Preview controls | Passed in isolation | `tests/whatif/preview.test.ts` verifies production shutoff, preview Auth origin, denied access, explicit consent, projection and throttling. The paired test checks exact outbound payload and service disable behaviour. |
| Existing GoBela Superbrain | Passed targeted regression | Worker, reasoning access, paid AI and gateway quote suites. Paired and targeted run totals 35 tests. Includes no production connectivity. |
| GoBela route smoke | Prior baseline passed | Local `/whatif` returned 200. Production-mode routes returned 404 and the homepage retained existing analytics markup. Webpack build passed on the preceding preview baseline. |
| WHAT IF Worker regressions | Prior paired bridge baseline passed | `5da7650` passed build, all script regressions, source and graph checks, and concurrent rate tests. |
| Hosted, real users, and production | Pending | Distinct staging Auth and Worker bindings, hosted browser sign-in, source freshness, private user tests, and production readiness review. |

Run `npm run typecheck` and the normal GoBela regression suites as appropriate. Build the WHAT IF bridge checkout first, then set `WHATIF_TEST_WORKER_CHECKOUT` to its absolute path and run `npx vitest run tests/whatif` in GoBela. Omitting the variable skips the paired test. See [development log](DEVELOPMENT_LOG.md).

Issue #1 baseline follow-up: all nine committed Flutter tests passed at `childassist@34abfb3` in a scratch directory. GoBela typecheck and 35 targeted tests passed against the hardened bridge `df9bebd`. Worker tests confirm byte-bounded ingress and that transient graph storage failure yields 503 with a generic error while legitimate empty queries remain supported. The branch-only deployment rule was compared to the existing Vercel configuration and the production cron was unchanged.

Team handoff follow-up for 008/097: the paired test injects a transient graph read error on the Worker side, verifies the GoBela API returns an availability error without internal details, then confirms a subsequent lookup returns reviewed evidence after recovery. This is local fault injection, not evidence of hosted recovery.
