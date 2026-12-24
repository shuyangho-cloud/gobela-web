# WHAT IF team handoff protocol

Use the [116-item master checklist](MASTER_CHECKLIST.md) and the existing [WHAT IF issue #1](https://github.com/shuyangho-cloud/what-if/issues/1). Work notes and evidence travel through the existing private issue threads. Codex alone edits `MASTER_CHECKLIST.md`. A handoff can recommend a status. Only the checklist records the accepted status.

| Agent | Responsibility | Thread and initial scope |
| --- | --- | --- |
| Kimi | International research intelligence, primary sources, provenance and uncertainty | [#2](https://github.com/shuyangho-cloud/what-if/issues/2), lead 009–018 and 107–116. Initial narrow handoff requested for 016: a small original-source review batch with dates, language and limitations. |
| Claude | Independent architecture, security, research and implementation verification | [#3](https://github.com/shuyangho-cloud/what-if/issues/3). Initial review requested for 003–008 and 097: the named GoBela and Worker commits, preview isolation and high-severity risks. Review without changing the implementation. |
| Codex | Lead implementation, integration, tests and checklist reconciliation | [#4](https://github.com/shuyangho-cloud/what-if/issues/4). Own paired preview implementation through 003–008 and 084/097 acceptance. |
| ChatGPT | Cross-thread progress and conflict monitoring | [#5](https://github.com/shuyangho-cloud/what-if/issues/5). Coordinate status and dependencies. |

## Required handoff

```text
Run ID / UTC or SGT timestamp:
Checklist item ID(s):
Assigned agent / receiving agent:
Task status:
Scope and files or research sources claimed:
Research evidence (source link, date, language, limits):
Proposed implementation (or reason to defer):
Independent review findings (severity, evidence, reviewed commit):
Test results (command, environment, result, gaps):
Git commit reference (repo, branch, full SHA or none for research):
Outstanding blockers:
Next action (owner and expected check-in while active):
Prior handoff(s) and superseded references:
```

Use the checklist status vocabulary. A research-only handoff may use “none” for implementation, tests or Git SHA if the reason is explicit. A review identifies the exact diff or SHA, the test environment, and whether findings were reproduced. Name the release gates a review did not exercise. An agent label in an issue is self-reported.

## Claim, review and reconcile

1. Read issue #1 and the latest comments on #2–#5. Check Git and [next actions](NEXT_ACTIONS.md). Claim the checklist ID, scope, files and branch in the owner's issue before working. If a claim overlaps, resolve scope in #4 before any write to those files. A review claim can overlap an implementation claim because the reviewer works against an immutable revision.
2. Kimi posts source evidence to #2. Preserve original URLs, publication dates, language and evidence limitations. Claude posts findings to #3 against a specified commit or source package. Codex acknowledges consumed handoffs by comment reference in #4 and records accepted results in the appropriate register. If a new revision changes reviewed code, send it for re-review. Claims and review recommendations are not evidence of completion.
3. Work in an isolated worktree or branch derived from the agreed revision. Researchers and reviewers keep implementation files unchanged and can use scratch checkouts for reproduction. Never edit another agent's log or worktree. Use one owning branch for each implementation scope, avoid force pushes, and confirm tests against the exact commit before integration.
4. Codex updates checklist state only after reviewing evidence and test scope. Hosted verification stays open until hosted evidence exists. Integrate reviewed changes through the authorised review process only. No production changes, deployment, new spend, credential changes, or sharing of sensitive data is authorised by this protocol.
5. Post one evidence-based session update to #4, linking peer comments, changed files, full commit references, tests and blockers. Avoid duplicate updates. GitHub issue activity does not start an agent or prove unattended execution.

## First reconciliation

Issues #1–#5 were read on 24 December 2026. The role instructions are present; no completed Kimi or Claude handoff was available at the start of this session. Do not mark their work started, complete, or reviewed on their behalf. Keep the next hosted gate blocked pending separate Auth and Worker staging bindings.
