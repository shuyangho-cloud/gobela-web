# Nullable current-account requirements — 1 December 2026

First signed-in production acceptance returned explicit incomplete-data failure. Official Stripe Account schema permits requirements=null. Preserve account ID/capability checks and payment validation, but show unavailable requirement counts when absent/null. Never interpret that as zero overdue requirements. Present malformed requirement arrays remain rejected. String unavailable marker is readable by the already-loaded founder client, avoiding another forced session reload. No key scope expansion, new credential, financial mutation or general-key fallback.

Validation and live retry must be recorded after this correction; don't call Payments fully verified until it succeeds. Reference: https://docs.stripe.com/api/accounts/object#account_object-requirements (read through stripe docs).

# Current production reconciliation — 1 December 2026

Owner authorized completing/deploying Payments. Integrated main68bbccf with this Payments branch in an isolated checkout; resolved Workspace/API conflicts by retaining both founder Payments and deployed billing-reconciliation action. Budget adapter, dependency locks and existing founder authorization preserved. Restricted live read key created via Stripe after action-time approval and owner passkey verification; saved as Production-only Secret SUPERBRAIN_STRIPE_READ_KEY in verified gobela-web project. Account pinned to verified acct_1TVBWoFK3FXFoWxm. No key value in source/docs. Stripe tab closed as requested.

Validation and live acceptance are ongoing; do not infer activation from provisioning. Original review scope and limitations below remain. New full completion authorization supersedes prior approval-pending statements only; unknown live results remain unknown.

# Current-main reconciliation — 26 November 2026

Payments PR6 integrated with approved production privacy main4111a43 in an isolated checkout. The merge has no conflicts and preserves the budgeted AI adapter, ZDR/no-training guard, Next16.4.6 and dependency lock unchanged. This updates review source only; no production deployment or payment-monitor activation is authorized by this merge.

Stripe connector account discovery returned the same authentication-accepted/retry response twice; stop unchanged retries and treat live account access as unverified. Dedicated restricted read-key/account configuration remains absent from production metadata. Do not substitute the general checkout secret or interpret connector authorization as a provisioned application key. Browser/live-key acceptance remains open.

The original review notes below remain applicable. API version pin is retained; no billing/webhook integration upgrade is bundled.

# Founder payment monitor — disabled review

Adds a read-only Payments tab to Superbrain. Existing signed-in account verification plus gb_founders membership run before any Stripe access. No editable user metadata grants access. The view is mounted only in the founder workspace and keyed to account identity; the shared browser client fences account changes, and unmount aborts late updates. Responses are no-store and do not persist locally.

Configuration remains OFF. To review live reads later, provision SUPERBRAIN_STRIPE_READ_KEY as a dedicated rk_live_ restricted key with PaymentIntents, expanded Charges and the current-account read permissions, verify SUPERBRAIN_STRIPE_ACCOUNT_ID, then explicitly enable SUPERBRAIN_PAYMENTS_READ_ENABLED=true. No general checkout secret fallback. No credentials are committed or provisioned by this change. If required account access is unavailable under a least-privilege key, keep disabled; do not widen permissions silently.

Read flow: fixed Stripe host, GET only, redirects refused, shared20second deadline; current account identity checked first. Latest two pages (up to200PaymentIntents) are scanned, duplicates/malformed records cause explicit unavailable errors, further pages produce visible partial coverage. Metadata is only a founder-origin hint; no attempts or errors are suppressed. Awaiting-method records are never equated to declines, revenue loss or payout debt. Succeeded records explicitly lack booking-fulfilment verification. Snapshot time is shown; no continuous monitoring claim.

The browser receives only allowlisted payment ID/amount/currency/created/status/assessment/partner/founder-origin hint and account enabled flags/requirement counts. No customer/card/receipt details, raw Stripe objects, client_secret, API errors or keys. Currency values use currency-specific minor units, including Stripe's legacy ISK/UGX representation. Account method-specific restrictions are not inventoried by this read.

This is the first manual read-only view, not completed operational alerting. Signed webhook ingestion, expired Checkout sessions, historical failed attempts that later succeeded, booking reconciliation, independent refund/dispute inventory, rate limits and out-of-band alert delivery remain separate. No webhook endpoint changed. No charge/cancel/refund/retry/contact, cron or notification is added. Existing execution budget/control remains unchanged. No deployment or production activation performed.

Review source against current main5c1e4b7. Requirements/evidence: childassist outputs/superbrain-closeout-2026-11-11. Retain separate mobile/native approval gates.

References: https://docs.stripe.com/api/payment_intents/list ; https://docs.stripe.com/api/accounts/retrieve ; local Next16.4.2 route-handler documentation. API version2026-10-28.endive verified against current official reference.

Read-only live webhook inventory on12November: three enabled destinations; Connect stripe-webhooks already subscribes to payment_intent.payment_failed and checkout.session.expired as well as account/success/transfer events. Checkout fulfillment destination subscribes to completed and async_payment_succeeded. Current local Connect code records non-account events as observed only. Deployed function source/event delivery still must be independently verified; subscriptions alone do not prove alerting or delivery health. No endpoint changed.
