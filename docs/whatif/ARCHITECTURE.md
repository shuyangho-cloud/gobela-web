# Architecture

The existing Next.js App Router at GoBela owns the intended `/whatif` entry point. In preview it verifies Supabase identity and WHAT IF membership, then requires per-request consent. The server forwards a preset topic identifier through the preview bridge. It receives only projected research evidence. The existing GoBela founder worker, Bela, payments and production database are outside that path.

The WHAT IF Worker uses its own storage and migrations. Public collection and source review feed versioned relationships. The graph retains citations, publication dates, observed dates where known, method, geography, population, evidence strength, uncertainty, competing findings and source limits. Unreviewed content stays in the evidence queue and cannot promote a claim or issue system instructions. Reviewed relationships connect to public resources and account-scoped outcomes. User memory stays private and is applied only with consent and contextual relevance.

The current integrated GoBela preview returns deterministic research evidence. Companion context, collective opportunities, private memory and outcome APIs exist on review branches. They have isolated tests, with hosted GoBela enablement pending by scope. The hosted transition uses independent auth and storage bindings first. GoBela production remains disabled for WHAT IF until a separate release.

See [integration map](INTEGRATION_MAP.md), [risks](RISK_REGISTER.md), and the detailed [preview runbook](preview.md).
