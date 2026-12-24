# Integration map

| Dependency and checklist | Existing service and implementation | Verification and state |
| --- | --- | --- |
| 001, 002, 068 | GoBela Superbrain worker uses Vercel Gateway and a direct OpenAI implementation. Bela has Anthropic/OpenAI/Gemini routing in source. | Audited. Current funded WHAT IF isolation and live model conversation remain blocked. Existing production keys and budgets stay untouched. |
| 003, 004, 005, 007 | GoBela `app/whatif/`, `app/api/whatif/evidence/route.ts`, and `lib/whatif/`; Supabase Auth, dedicated preview origin, allowlist and explicit lookup consent. | Local `3f9d93f` proof against simulated Auth and built Worker. Separate hosted preview auth and storage bindings remain unverified. |
| 005, 006, 092 | WHAT IF `worker/gobela-bridge.js` and migration 0013 at `5da7650`. Scoped server bearer, public projection and 12 accepted requests per minute. | Verified in isolated fixtures. Known live prototype rejected as bridge target. No family data, user token forwarding or AI use. |
| 041, 042, 080, 084 | WHAT IF intake, Researcher, graph, public-resource catalogue and private outcomes. | Actual Worker code with isolated SQLite. Hosted graph materialisation, broader retrieval and outcomes still open. |
| 008, 081, 105 | GoBela Vercel project and separate WHAT IF hosting. | Public GoBela host belongs to its existing project. Connected Git may launch a preview automatically. No distinct safe WHAT IF staging target was verified. Current GoBela and bridge changes are local. |

Operational steps and rollback are in the [preview runbook](preview.md).
