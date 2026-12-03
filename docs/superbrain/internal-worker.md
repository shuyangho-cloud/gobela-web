# Internal founder worker

The production cron invokes `/api/superbrain/worker` every 15 minutes. It requires a server-only `CRON_SECRET` of at least 32 characters, production environment and `SUPERBRAIN_WORKER_ENABLED=true`. It remains disabled unless explicitly configured. Deploy database migration `20261203012838_superbrain_internal_worker.sql` before enabling the worker.

Each invocation prepares at most one internal AI draft. A durable job key binds it to the Singapore day and the current ranked evidence. A two-minute database lease prevents concurrent claims. Existing saved founder decisions are reused, never replaced. Expired leases after the generation checkpoint become uncertain and cannot automatically call the model again. Failures before generation can retry after one hour, up to three claims. Superseded evidence is retired without creating a draft.

The worker reads bounded business records and pending application IDs/status/dates. It does not load intake contact details or private uploads into the model context. It has no publishing, ads, payment mutation, messaging, health or clinical tool. Saved outputs are internal unverified drafts visible through founder decision history.

Founder pause stops new claims and generation checkpoints. It cannot undo a model request already in flight. Every actual model call still requires the existing atomic weekly AI budget reservation, current pricing/FX contract, privacy evidence and billing receipt. The S$70 Singapore weekly split remains S$50 ads/S$10 AI/S$10 held reserve. Gateway's separate US$4 weekly project limit is an additional backstop, not the Singapore accounting ledger.

A pricing contract expires within 24 hours; static configuration will then block further work. Automatic evidence refresh is not implemented. Uncertain jobs require reconciliation; there is no blind paid retry or fabricated completion. External campaign publishing remains a separate gated workflow.

Validation: worker orchestration/auth tests, PGlite lease/RLS/atomicity tests and native PostgreSQL 17 synthetic fixture rehearsal. The fixture rehearsal does not replace a full production-schema dependency rehearsal before applying the migration.

## Verified quote refresh and funding preflight

`SUPERBRAIN_AI_AUTO_QUOTE_ENABLED=true` opts the Gateway route into fresh evidence lookup. It preserves the configured model, provider, input/output limits, maximum USD reservation and SGD accounting ceiling. Only the explicitly configured GPT4.1mini/OpenAI or Gemini2.5FlashLite/Vertex route is supported. Each refresh requires current public endpoint pricing and ZDR/no-training capability, plus the ECB's daily USD and SGD reference rates (no older than four days). Evidence failure or a price/FX increase beyond the existing bound blocks before generation. Quotes last one hour; no provider request, invoice or bank settlement is invented by renewal.

Before generation, the production worker also reads Gateway credit access and requires sufficient paid balance for the entire maximum request. This read does not generate tokens or reserve budget. Insufficient funding becomes a blocked preparation job. An already uncertain generation remains uncertain with its cost held; funding changes do not automatically retry it.

Initial funding acceptance: authenticated Gateway access succeeded but balance initially could not cover the US$0.02 request. A later check showed sufficient existing credit and a successful provider call; do not infer that a purchase is needed. Dashboard offers US$5 free credits for a limited model set; the reviewed route was not proven eligible. The minimum paid top-up is US$10, above the owner's S$10 weekly AI allocation. No purchase or auto-reload has occurred. A one-time funding exception is pending, separate from the unchanged S$10 weekly AI usage cap.

## Delayed billing and durable drafts

Billing lookup may return404 while usage is ingested. The adapter waits only for billing, with a bounded deadline; it never repeats generation. Worker runtime is90seconds within its two-minute lease. Privacy-confirmed and validated candidate drafts can be staged in service-only private storage after the provider receipt is recorded. They remain unavailable through the public API until authoritative billing settles. Recovery saves a draft/task once, preserves founder edits, and removes the temporary copy. Original uncertain jobs are never automatically regenerated.

The durable-billing pipeline has a new internal identity revision. Existing uncertain job IDs remain untouched and are not rerun. The earlier successful call settled but its withheld body was unavailable; a corrected preparation uses the revised stable identity, reserves its own bounded cost and retains the old unresolved hold. This creates no external publication and must not be described as recovering the lost response.
