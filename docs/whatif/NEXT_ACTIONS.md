# Next actions

1. **003–005, 081** — Verify a protected GoBela preview target, an independent WHAT IF staging database and service origin, and isolated Supabase Auth. Record ownership, deployment side effects, permission and rollback. The previous inventory found only the live WHAT IF Site. Leave the live Site and GoBela production unchanged.
2. **008, 084, 097** — Use synthetic accounts to repeat the paired acceptance path on the protected hosted preview. Verify allowed and denied sign-ins, explicit consent, upstream payload, public evidence, privacy isolation and disabled production routes.
3. **078–083, 085** — Run the existing collection and Researcher workflow across two actual unattended windows and read back one reviewed relationship. Track failures and retries, source date disputes, verification throughput and retrieval quality separately from raw record counts.
4. **098–104** — Define a small consenting pilot, assess usefulness and barrier resolution, and monitor costs. Obtain approved independent limits before enabling model spending.
5. **105, 106** — Present release evidence for an explicit production decision. Expand only after outcomes and privacy gates are verified.

For the bounded local queue and manual controls, use the [persistent worker runbook](LOCAL_WORKER.md). Hosted acceptance also depends on resolving the independent review findings.

For agent ownership, claims and review gates, use the [handoff protocol](TEAM_HANDOFF.md). For each session review [the permanent checklist](MASTER_CHECKLIST.md), Git and failing tests first. Update the outcome, check small reversible changes, and commit them. Maintain one roadmap. Keep preview and synthetic results labelled at their actual scope.
