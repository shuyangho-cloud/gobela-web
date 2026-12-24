# Development log

| Date (SGT) | Work and evidence | Commits and release state |
| --- | --- | --- |
| 24 Dec 2026 | Initial repeatable checklist established 21 verified items against 116 total. | GoBela local `cf8e9be`; historical lowercase file superseded by `MASTER_CHECKLIST.md`. |
| 24 Dec 2026 | GoBela preview route, auth and evidence bridge. GoBela Next.js Webpack build and production-mode routing smoke passed. A later paired test validated allowed and denied access against the real Worker with synthetic Auth. | GoBela local `0c7e5c0`, `3f9d93f`; WHAT IF local bridge `5da7650`. Hosted releases pending. |
| 24 Dec 2026 | Migrated all 116 items to permanent IDs and statuses, retained 21 verified items, added evidence registers and extended the paired pathway to authenticated intake, persisted relationships, retrieval and isolated private outcome readback. | Directive implementation commit is the Git revision containing this entry. Local review branch. No production release. |

Baseline WHAT IF research includes graph `ec1472a`, Atlas `ec21ce4`, Collective `bb709d0`, and Personal `630030c`, on private WHAT IF review branches. Their existence does not verify a live GoBela integration.

## GitHub issue #1 execution

Read the complete work order and audited all 116 IDs against Flutter, GoBela web, and WHAT IF. The dated source map records exclusions and dependencies. The WHAT IF Worker now rejects oversized bridge input while reading, distinguishes storage failure from empty research, and preserves the deterministic Companion fallback. The full Worker regression suite passed. Nine Flutter baseline tests passed from a clean committed snapshot, separate from the user's working tree. The verified Worker feature branch is `review/gobela-module-bridge` at `df9bebd`. The exact GoBela review branch is excluded from Vercel Git auto-deployment. No production rollout.

## Team coordination and paired bridge recovery

Reconciled issue #1 and threads #2–#5. No completed peer handoff was posted at the start of the session. Established the shared [handoff protocol](TEAM_HANDOFF.md) in the existing GoBela review branch. The paired test now exercises transient graph read failure and recovery through the actual GoBela-to-WHAT IF bridge, preserving independent authorization and withholding internal error details. This is synthetic isolated evidence under 008/097. Hosted release and independent review remain open.

## Persistent local worker

Installed the bounded, user-level [WHAT IF worker](LOCAL_WORKER.md). Two official Codex runs produced local-only evidence commits and issue #4 receipts, with automatic progression and a pause at the hosted staging gate. Initial startup errors were diagnosed and the recorded task resumed without resetting its attempt count. Reconciled issue #1 without editing its checked state. Claude's independent release blockers remain open. The local scheduler is loaded and paused, with no production changes.

## Kimi continuation and Claude release blockers

Further verified Kimi item 016 material against the primary cooperation experiment, UNDP report, and official CFPS instrument. No research was published to the live graph. Implemented and tested Claude C-01 on the separate WHAT IF Worker review branch. English and Chinese fixtures bypass private retrieval, proposals and provider calls, with an ordinary-query regression. Hosted execution, independent re-review and C-02 account-wide erasure remain open. No checklist item sums changed.
