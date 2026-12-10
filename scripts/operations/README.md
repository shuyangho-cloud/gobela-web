# Superbrain availability

The production internal worker remains scheduled by Vercel every15minutes. Its durable jobs retain cost holds after uncertain outcomes; never clear one or rerun paid generation merely to make a status green. Founder stop, weekly limits and channel flags remain authoritative.

The independent GitHub workflow runs hourly at minute17, plus manual dispatch. It checks the real command-centre page, anonymous denial on private review routes and worker authorization protection. Each failed probe retries at most3times; a persistent failure fails the workflow. No secrets, paid model calls, publishing requests or write-capable token are used. GitHub Actions standard runner usage/limits apply; this does not purchase an uptime service.

GitHub scheduled runs are best effort and may be delayed or disabled by the provider. Watch this workflow through GitHub's normal Actions notification settings; no separate email/SMS destination has been configured. A passing public probe does not prove founder sign-in, database queries, AI output quality or notification delivery. Check the private worker receipt daily: latest expected Singapore-day job should finish; inspect blocked/uncertain jobs without blind retries.

For an incident: inspect the failed workflow and Vercel runtime logs, independently confirm the custom domain and latest READY production deployment, then check Supabase health and latest gb_brain_jobs receipt. Preserve records and budget holds. Do not disable authentication, widen access, restart shared databases, roll back data or enable external execution to restore a green status. Apply a reviewed source rollback only after confirming the incident and preserving newer data.

Run locally:

```
node --test scripts/operations/check-availability.node-check.mjs
node scripts/operations/check-availability.mjs
```
