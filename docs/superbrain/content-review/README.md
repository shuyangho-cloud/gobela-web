# Private Content review — review candidate, 8 December 2026

Adds a founder-only **Content review** tab to the existing Superbrain. For each Singapore date, the owner can prepare three visual suggestions, inspect every carousel slide, choose one, request changes or reject, upload new artwork, save an immutable revision, compare prior versions, and approve the exact current fingerprint. Approval records a private event; it never creates a channel action or publishes.

## Scope and media

The first implementation renders three editorial graphic concepts, each with two actual 1080 × 1350 PNG slides and the official approved logo. It uses no paid generation, new cast, identity reference photographs, provider prices or availability claims. These are explicitly labelled **graphic review drafts**, not finished cinematic campaign media. Templates repeat across days; this feature does not claim AI personalization or a new autonomous content-generation service.

Owner uploads accept actual PNG/JPEG/WebP bytes, up to 2 MB, 320–4096 pixels per side and 12 million pixels. Sharp rejects animated/invalid inputs, normalizes orientation, strips metadata and stores PNG. The server uploads to private `gb-content-review` Storage, downloads and hashes the saved bytes, then uses the existing server service-role credential solely to seal the asset record. Image access is authenticated on every request with private/no-store responses. No signed public links, user local paths, or bearer tokens are saved in content payloads.

Revisions bind caption, title, source records and ordered immutable media hashes. SQL locks the day before the post and checks the expected latest version. A new revision resets current approval; historic approvals remain explicitly tied to their original versions. Selecting a different suggestion withdraws active approval of the previous selection without deleting history. Expired, unattached upload records cannot be added to new revisions. Failed preparation can resume only missing suggestions without replacing saved versions.

## Private access

Every route verifies Auth with `getUser` and existing `gb_founders` membership. All six new tables enforce RLS and ownership. Browser requests never receive the service-role key. Storage policies are restrictive for this bucket so older permissive policies cannot accidentally expose it; other buckets retain their existing policy outcomes. Authenticated users cannot update/delete stored media or modify versions/events directly. Public RPCs are security invoker wrappers around narrow helpers with explicit founder checks and fixed empty search paths.

Existing founder account-deletion protection remains applicable: transfer/archive/deletion of founder review records and Storage bytes requires a separately reviewed operator procedure. There is no automatic removal of approved history or orphan Storage bytes in this change. Pending unattached uploads expire for attachment after 15 minutes; expiry is **not** deletion. Do not enable a new retention job under this rollout.

## Deployment order — requires specific owner approval

1. Review paired web/database diffs and this request specification. Do not merge or deploy on the strength of earlier rollout approvals.
2. Rehearse `20261208023017_superbrain_content_review.sql` against the target's latest schema/policies. It creates new empty tables/indexes, private bucket and policies only; lock timeout 2 s, statement timeout 15 s, transaction guarded. No existing table rows are rewritten. Existing-data rehearsal uses captured contracts rather than production personal rows; actual production migration has not run.
3. Apply that single additive migration through the normal reviewed Supabase release process.
4. Provision the existing verified official logo using the current marketing asset mechanism and the existing server service-role environment secret. Never copy private family reference binaries into source control.
5. Deploy the exact reviewed web commit with `SUPERBRAIN_CONTENT_REVIEW_ENABLED=true`. Omission/false fails closed with 503 after authentication. No cron, publishing connector or execution/budget flag changes are needed.
6. Founder smoke: prepare three suggestions, preview every slide, upload artwork, request changes, save revision, compare history, choose and approve exact version. Verify parent/anonymous denial and no `gb_actions` change. Do not approve or publish real campaign content merely to smoke-test deployment.
7. Rollback: disable this feature flag/revert the web commit. Preserve private rows/media for review; do not drop tables/bucket or erase approval history as rollback.

## Verification

- Final regression command: `npm test -- --hookTimeout 60000`. The longer setup allowance accommodates PGlite on the busy local host; it does not weaken assertions. The native runtime test is opt-in and is also run separately against actual local Auth/Storage. Final full suite: **204 passed, six opt-in tests skipped**. See the saved review packet for individual logs.
- `npm run typecheck` and `next build --webpack`: passed.
- PGlite executes the actual new migration, including old broad Storage policy fences, immutable history, exact/stale fingerprints, rejection/change-request gates, and anonymous/non-founder denial.
- Captured production contract rehearsal now includes the new migration after the reviewed existing migrations. A separate native PostgreSQL 17 + GoTrue + PostgREST + Storage stack also applied the captured schema and new feature successfully. This is not a production data restore or production deployment.
- New renderer test decodes every generated slide and checks native dimensions. Production-logo drafts were separately rendered and visually inspected locally; fixture renderer tests use a transparent placeholder to remain self-contained.
- Opt-in real runtime test: `tests/superbrain/content-runtime.test.ts`. Requires dedicated loopback-only Auth/Storage/app services, a synthetic founder and parent, provisioned official logo, and private environment configuration. It refuses non-loopback targets, prepares images idempotently, uploads bytes, saves feedback/revision, refuses stale approval, approves exact current version, rereads history/bytes, denies parent access and media overwrite/delete, and verifies no publishing actions. Do not point it at production or an account with real work.

For that opt-in test set `GOBELA_CONTENT_TEST_URL` (ending `/api/superbrain/content`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GOBELA_CONTENT_TEST_EMAIL`, `GOBELA_CONTENT_PARENT_EMAIL`, `GOBELA_CONTENT_TEST_PASSWORD` through private local configuration. Run `npx vitest run tests/superbrain/content-runtime.test.ts`. Do not paste credentials into shell history, documentation or PR descriptions.

The local preview signs out on page reload by existing design; saved database versions, feedback, approvals and uploaded bytes persist independently of that temporary browser session.

## Browser acceptance and follow-up fix

The owner-requested local-only account successfully prepared three actual carousel drafts. Native Chrome testing selected suggestion 1, saved a change request, uploaded a replacement PNG through the real file picker, edited the caption, removed the old slide, saved version 2, viewed both slides and source provenance, checked the exact-version acknowledgement and approved it. The screen displayed **“This exact version is approved. Nothing was published.”** History retained the original feedback, revision summary and exact approval. Layouts were visually inspected at 375, 768, 1024 and 1440 CSS pixels; controls and long fingerprints wrapped within the page. This is browser emulation, not a physical-device claim.

A temporary local GoTrue `/user` 504 was incorrectly shown as invalid credentials by the existing shared Auth helper. The new Content review identity check now distinguishes Auth/network outages (503 with saved-review-safe retry guidance) from genuinely invalid or anonymous sessions (401), while retaining server identity verification and founder/feature gates. Targeted tests cover both cases. No automatic retry of uploads, revisions, approval or publishing was introduced.

Read-only persistence verification after app and dedicated Storage restarts confirmed that approved versions, feedback history and exact image bytes remained stored. A read during Storage startup failed closed (503); the subsequent readiness check passed. No production records or shared Docker services were changed.
