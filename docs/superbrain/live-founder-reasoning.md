# Live founder reasoning

The existing founder Ask route is a deterministic evidence answer. The new founder-only POST `/api/superbrain/founder/reason` performs one bounded model decision, validates its selected priority against current evidence, and saves an internal draft/task through the existing founder decision RPC. Today exposes “Reason and prepare the next move”; saved AI work is visible in decision history. No publication or external tool authority is granted.

The request includes a whitelist of at most six sanitized priority summaries, six evidence references per priority and five steps. It excludes raw enquiries, contact details, family records and arbitrary user prompts. Returned drafts remain explicitly unverified. Stable Singapore-day/evidence identity reuses saved work; budget reservations refuse concurrent duplicate permits. Invalid or partial output does not become a successful AI decision. Ambiguous costs remain held.

## Existing provider reuse

`SUPERBRAIN_AI_TRANSPORT=openai-direct` reads the existing server-only `OPENAI_API_KEY`, contacts only the official OpenAI Chat Completions endpoint, requests `store:false`, standard service tier and one completion, and has no fallback or retry. Supports the explicitly allowlisted gpt-4o-mini and gpt-4.1-mini model families. It does not send the key to AI Gateway or reuse the public parent chat route. Provider model access/quota is not inferred from key existence.

The existing Gateway path remains available when transport is unset. Both use the deployed atomic AI reservation RPC and its existing paused/disabled policy checks. No SQL migration or permission change is needed.

Direct API usage is NOT provider invoice evidence: the real chatcmpl receipt and bounded token counts are recorded in founder audit, without prompts or output; the entire maximum quote remains reserved pending manual invoice reconciliation. The Gateway reconciliation tool cannot reconcile these direct receipts. Do not fabricate gateway receipt IDs or zero-cost settlements. Direct invoice reconciliation/long-running scheduling remain separate follow-up work.

## Activation gates

No new flags or policies are enabled by this source change. Existing deployment requirements remain:

- Valid `SUPERBRAIN_AI_COST_CONTRACT` (reviewed pricing/routing/FX evidence, at most24h validity), matching `SUPERBRAIN_AI_MODEL` and atomic AI budget authority.
- For direct transport, reviewed `SUPERBRAIN_OPENAI_DIRECT_PRICING` JSON with matching model, reviewedAt/expiresAt/evidence, positive integer inputUsdMicrosPerMillion/outputUsdMicrosPerMillion. The maximum quote must cover input UTF8 bytes plus512 envelope tokens and requested maximum output; never assume cached-input discounts/free credit.
- Verified account privacy evidence `SUPERBRAIN_OPENAI_PRIVACY_EVIDENCE` and future `SUPERBRAIN_OPENAI_ZDR_VERIFIED_UNTIL`. store:false alone does not establish ZDR; the previously approved privacy requirement is retained.
- Existing `SUPERBRAIN_AI_ENABLED=true` plus database policy/controls. No paid request is authorized by merely detecting a key; external Meta/execution server flags can remain off.

Operator evidence must be real, current and account-specific. Do not fill these fields to bypass failed checks. Credentials remain in existing secure production configuration. One bounded live receipt and authenticated end-to-end acceptance are required before claiming operation. This is a first live reasoning/internal-work path, not the recurring autonomous worker.

Official transport reference: https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create
