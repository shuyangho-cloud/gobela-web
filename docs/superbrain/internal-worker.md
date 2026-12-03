# Internal founder worker

The production cron invokes `/api/superbrain/worker` every 15 minutes. It requires a server-only `CRON_SECRET` of at least 32 characters, production environment and `SUPERBRAIN_WORKER_ENABLED=true`. It remains disabled unless explicitly configured. Deploy database migration `20261202150000_superbrain_internal_worker.sql` before enabling the worker.

Each invocation prepares at most one internal AI draft. A durable job key binds it to the Singapore day and the current ranked evidence. A two-minute database lease prevents concurrent claims. Existing saved founder decisions are reused, never replaced. Expired leases after the generation checkpoint become uncertain and cannot automatically call the model again. Failures before generation can retry after one hour, up to three claims. Superseded evidence is retired without creating a draft.

The worker reads bounded business records and pending application IDs/status/dates. It does not load intake contact details or private uploads into the model context. It has no publishing, ads, payment mutation, messaging, health or clinical tool. Saved outputs are internal unverified drafts visible through founder decision history.

Founder pause stops new claims and generation checkpoints. It cannot undo a model request already in flight. Every actual model call still requires the existing atomic weekly AI budget reservation, current pricing/FX contract, privacy evidence and billing receipt. The S$70 Singapore weekly split remains S$50 ads/S$10 AI/S$10 held reserve. Gateway's separate US$4 weekly project limit is an additional backstop, not the Singapore accounting ledger.

A pricing contract expires within 24 hours; static configuration will then block further work. Automatic evidence refresh is not implemented. Uncertain jobs require reconciliation; there is no blind paid retry or fabricated completion. External campaign publishing remains a separate gated workflow.

Validation: worker orchestration/auth tests, PGlite lease/RLS/atomicity tests and native PostgreSQL 17 synthetic fixture rehearsal. The fixture rehearsal does not replace a full production-schema dependency rehearsal before applying the migration.
