# Risk register

| Risk and IDs | Existing mitigation | Release gate |
| --- | --- | --- |
| Production traffic or inherited credentials, 003–008, 092, 105 | Preview flag, exact Auth binding, known production rejection and server scope. Production Worker and customer operations outside the module path. | Verify separate staging ownership, aliases, credentials, data and rollback before Git-triggered preview or release. |
| Family or member data leakage, 091–097 | Public evidence projection and independent machine bearer. Private APIs enforce owner scope, consent and deletion in isolated tests. | Full hosted identity and access-control testing, privacy review and retention audit before onboarding real users. |
| Credible-looking inaccurate evidence, 016, 041, 042, 085 | Structured sources, review status, limitations, versioning and source-correction suppression. | Original-source review and independent quality check. Partial feed and unattempted queue remain visible. |
| Uncontrolled paid AI, 068, 104 | New pathway uses deterministic retrieval and no paid AI. | Dedicated enforceable WHAT IF allowance and credential, plus permission and receipts, before live inference. |
| IP and regulatory unknowns, 088–090, 096 | Roadmap retains explicit research gates. | Competitor, trademark, patent and international privacy work remains outstanding. |
| Overstating simulations or outcomes, 059, 073, 094, 102 | Label synthetic test data and separate private outcome reports from verified research. | Consented user research and outcome measurements before adoption claims. |
