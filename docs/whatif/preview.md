# WHAT IF as a GoBela module

## Verified routing and launch boundary

Vercel project inventory and domain readback identify `gobela-web` as the project with verified `gobela.sg` and `www.gobela.sg` aliases. Neither domain is scoped to a branch in the returned configuration. The second `gobela-web-2a5q` project has only its Vercel hostname. GoBela uses Next.js App Router without a base path or wildcard redirect in `next.config.ts`. The existing Vercel cron targets only the Superbrain worker and is outside this change.

The new `/whatif` and `/api/whatif/evidence` routes belong to the GoBela app. They are hidden unless running in a designated preview with a separate Supabase Auth project. `VERCEL_ENV=production` and the known production Supabase project both fail closed. In the designated preview, the root layout suppresses the shared Bela widget and analytics scripts. The production rendering path remains the existing one. No DNS, rewrites, aliases, Google Analytics property or existing API changes are needed.

## Identity, consent, and data flow

The module reuses GoBela's Supabase browser client and server-side `auth.getUser()` validation. Account IDs must be explicitly listed in the server-only WHAT IF preview permission list. This is separate from the existing founder authorization table. Use synthetic preview users and the preview Auth URL/key, never the production project or service role. A signed-in user explicitly consents to each lookup. The local page uses a fixed catalogue of research topics without free text.

The GoBela backend forwards only the topic code and a dedicated machine credential over HTTPS to the paired WHAT IF preview Worker. It never forwards the user's bearer, identifier, private context, cookies or production records. The Worker endpoint reads only supported/associated public graph evidence and has a shared preview limit of 12 accepted requests per minute. Both sides fail closed on disabled flags and invalid responses. The GoBela call uses a five-second timeout, no redirects, bounded response parsing and no cache. The standalone Site remains an experimental research environment. No model calls are made by this path.

## Isolated preview checklist

- Build from the two tested commits. Keep the GoBela branch local until a safe target is confirmed because pushing to the connected repository may start a Vercel preview. Never alias either GoBela production hostname.
- Use a protected preview project or explicit preview deployment without inherited production database, payment, Superbrain budget, service-role or scheduled-job credentials. Verify that environment inheritance and deployment protection before starting it. Reuse the client and auth implementation with a separate Supabase project and synthetic accounts. Set `GOBELA_WHATIF_PREVIEW=1`, the preview Supabase public variables, and `GOBELA_WHATIF_PREVIEW_USERS` (comma-separated account UUIDs).
- Provision a distinct private WHAT IF staging D1 binding, apply the graph and bridge migrations and seed reviewed public fixtures. Set `WHATIF_POSSIBILITY_GRAPH=1`, `WHATIF_GOBELA_PREVIEW=1` the exact staging origin in `WHATIF_GOBELA_PREVIEW_ORIGIN`, and a dedicated `WHATIF_GOBELA_EVIDENCE_TOKEN`. Verify that the private-host platform permits this narrow service endpoint using the authorized deployment mechanism. The credential is distinct from Site owner or publisher credentials.
- Set GoBela preview's `WHATIF_PREVIEW_ORIGIN` to that separate HTTPS ChatGPT Sites origin and `WHATIF_PREVIEW_EVIDENCE_TOKEN` to the matching secret. The known standalone prototype origin is rejected. Check denied and allowed preview users, source links and upstream limits with synthetic data. No shared AI access is needed.
- Roll back by disabling either feature flag. A separate authorization decision is required for production GoBela identity enrolment, personal memory and relationships, or paid AI. For AI, reuse the existing cost-contract and provider receipt pattern with a separately funded key and independently enforceable budget, permissions, privacy terms and reservations. Existing founder/Bela credentials and workflow budgets must stay scoped to their existing uses.

The isolated GoBela tests cover production gating, auth, consent, payload projection and throttle propagation. The isolated WHAT IF tests exercise the actual bridge Worker against SQLite with seeded research and a concurrent request limit. These tests do not establish hosted preview connectivity, production auth federation or live gateway reuse.

Local loopback smoke returned 200 for the preview module and existing homepage, and 403 for an API POST without same-origin authorization. The preview HTML contained no Google Analytics script. The paired WHAT IF bridge commit is `5da7650`.
