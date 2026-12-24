# WHAT IF × GoBela master checklist

This is the only master checklist. IDs are permanent. Updated 24 December 2026 (SGT). Issue [#1](https://github.com/shuyangho-cloud/what-if/issues/1) is the permanent work order. See the [116-item source audit](ISSUE_1_AUDIT.md).

| Status | Count |
| --- | ---: |
| VERIFIED | 22 |
| IMPLEMENTED | 20 |
| IN PROGRESS | 11 |
| READY | 5 |
| RESEARCHING | 33 |
| BLOCKED | 5 |
| NOT STARTED | 20 |
| Total | 116 |
| Remaining | 94 |

**VERIFIED** requires evidence at the scope of the item. Scoped local tests can verify implementation controls. Hosted deployment, live automation, adoption and outcomes require evidence at their stated scope. **IMPLEMENTED** means code exists but the item's acceptance criteria remain open. **IN PROGRESS** indicates partial delivery or validation. **READY** can be picked up when it reaches priority. **RESEARCHING** means evidence or requirements are being assessed. **BLOCKED** has a specific dependency. **NOT STARTED** is queued work.

Dependencies, versions, evidence and blockers are referenced in the relevant registers. Verified items keep their original scope. See [next actions](NEXT_ACTIONS.md) for ordering and [development log](DEVELOPMENT_LOG.md) for the dated update.

## Phase 1 — GoBela integration foundation

[Integration](INTEGRATION_MAP.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 001 | Audit existing GoBela Superbrain architecture. | VERIFIED |
| 002 | Identify reusable AI APIs and services. | VERIFIED |
| 003 | Establish gobela.sg/whatif in a controlled environment. | BLOCKED |
| 004 | Reuse GoBela authentication. | BLOCKED |
| 005 | Isolate WHAT IF data, permissions and processing. | IMPLEMENTED |
| 006 | Implement independent API usage limits. | VERIFIED |
| 007 | Establish feature flags and rollback mechanisms. | VERIFIED |
| 008 | Verify existing GoBela functions remain unaffected. | IN PROGRESS |

## Phase 2 — World Intelligence Engine

[Research](RESEARCH_REGISTER.md), [Automation](AUTOMATION_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 009 | International news collection. | IN PROGRESS |
| 010 | Economics and market intelligence. | IN PROGRESS |
| 011 | Scientific research and discoveries. | IN PROGRESS |
| 012 | Emerging technologies and inventions. | IN PROGRESS |
| 013 | Employment and business opportunities. | IN PROGRESS |
| 014 | Government policies and social changes. | IN PROGRESS |
| 015 | Multilingual information collection. | IMPLEMENTED |
| 016 | Source verification and misinformation filtering. | IN PROGRESS |
| 017 | Automatic deduplication and knowledge updates. | VERIFIED |
| 018 | Continuous ingestion monitoring. | VERIFIED |

## Phase 3 — Understanding human beings

[Research](RESEARCH_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 019 | Human desires and motivations. | RESEARCHING |
| 020 | Childhood experiences and upbringing. | RESEARCHING |
| 021 | Family background and socioeconomic circumstances. | RESEARCHING |
| 022 | Education, intelligence and capabilities. | RESEARCHING |
| 023 | Biological differences and gender-related circumstances. | RESEARCHING |
| 024 | Emotional development and personality. | RESEARCHING |
| 025 | Friendships, relationships and social networks. | RESEARCHING |
| 026 | Culture, religion and geographical environment. | RESEARCHING |
| 027 | Health, disability and accessibility. | RESEARCHING |
| 028 | Luck, timing and unexpected opportunities. | RESEARCHING |
| 029 | Trauma, failure and resilience. | RESEARCHING |
| 030 | Ageing, life stages and changing aspirations. | RESEARCHING |
| 031 | Financial obligations and responsibilities. | RESEARCHING |
| 032 | Personal values, identity and meaning. | RESEARCHING |
| 033 | Environmental and institutional barriers. | RESEARCHING |

## Phase 4 — Human Possibility Graph

[Architecture](ARCHITECTURE.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 034 | Map the Desire Gap. | VERIFIED |
| 035 | Map the Awareness Gap. | VERIFIED |
| 036 | Map the Capability Gap. | VERIFIED |
| 037 | Map the Connection Gap. | VERIFIED |
| 038 | Map the Circumstance Gap. | VERIFIED |
| 039 | Map the Action Gap. | VERIFIED |
| 040 | Connect factors across all six gaps. | VERIFIED |
| 041 | Record evidence and uncertainty for every relationship. | VERIFIED |
| 042 | Distinguish correlation from causation. | VERIFIED |
| 043 | Track how possibilities change over time. | IMPLEMENTED |

## Phase 5 — Human Desire Atlas

[Research](RESEARCH_REGISTER.md), [Architecture](ARCHITECTURE.md)

| ID | Work item | Status |
| --- | --- | --- |
| 044 | Identify universal and individual desires. | RESEARCHING |
| 045 | Understand cultural differences. | RESEARCHING |
| 046 | Understand expressed versus unexpressed desires. | IMPLEMENTED |
| 047 | Understand conflicting and changing desires. | RESEARCHING |
| 048 | Identify recurring unmet human needs. | RESEARCHING |
| 049 | Connect desires to realistic opportunities. | IN PROGRESS |
| 050 | Validate findings internationally. | RESEARCHING |

## Phase 6 — Personal Possibility Graph

[Architecture](ARCHITECTURE.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 051 | Create voluntary personal life timelines. | IMPLEMENTED |
| 052 | Understand past decisions and experiences. | RESEARCHING |
| 053 | Map current circumstances and resources. | IMPLEMENTED |
| 054 | Understand changing goals and preferences. | VERIFIED |
| 055 | Identify unexplored possibilities. | IMPLEMENTED |
| 056 | Distinguish known facts from AI inference. | VERIFIED |
| 057 | Allow users to correct and delete personal memories. | VERIFIED |
| 058 | Generate relevant and achievable pathways. | IMPLEMENTED |
| 059 | Learn from actual user outcomes. | NOT STARTED |

## Phase 7 — Collective Possibility Network

[Architecture](ARCHITECTURE.md), [Risks](RISK_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 060 | Discover shared human aspirations. | RESEARCHING |
| 061 | Connect complementary skills and interests. | RESEARCHING |
| 062 | Identify collective unmet needs. | RESEARCHING |
| 063 | Connect people with relevant opportunities. | IMPLEMENTED |
| 064 | Connect businesses, institutions and talent. | RESEARCHING |
| 065 | Identify emerging market demand. | RESEARCHING |
| 066 | Enable consent-based human connections. | READY |
| 067 | Prevent exploitation and unwanted profiling. | RESEARCHING |

## Phase 8 — Companion and immersive experience

[Integration](INTEGRATION_MAP.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 068 | Connect companion to existing Superbrain AI. | BLOCKED |
| 069 | Replace fixed questions with adaptive conversations. | IMPLEMENTED |
| 070 | Understand conversational context. | IMPLEMENTED |
| 071 | Generate living mindmaps automatically. | NOT STARTED |
| 072 | Provide proactive relevant world intelligence. | NOT STARTED |
| 073 | Explore fictional alternative life pathways. | RESEARCHING |
| 074 | Translate possibilities into practical next steps. | IMPLEMENTED |
| 075 | Reduce tabs, buttons and unnecessary navigation. | READY |
| 076 | Maintain an intuitive futuristic experience. | RESEARCHING |
| 077 | Test whether users feel understood and helped. | NOT STARTED |

## Phase 9 — Continuous learning and automation

[Automation](AUTOMATION_REGISTER.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 078 | Verify automatic world intelligence collection. | IMPLEMENTED |
| 079 | Verify automatic source research. | IMPLEMENTED |
| 080 | Verify automatic knowledge relationship updates. | IMPLEMENTED |
| 081 | Verify GitHub synchronisation. | VERIFIED |
| 082 | Verify scheduled processes without ChatGPT being open. | BLOCKED |
| 083 | Track failed jobs and automatic recovery. | IMPLEMENTED |
| 084 | Use verified findings in companion responses. | IMPLEMENTED |
| 085 | Measure knowledge quality rather than record count. | IN PROGRESS |
| 086 | Maintain version history and audit logs. | IMPLEMENTED |
| 087 | Deliver material findings and progress updates to Shuyang. | VERIFIED |

## Phase 10 — Privacy, intellectual property and safety

[Risks](RISK_REGISTER.md), [Tests](TEST_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 088 | Establish global competitor and patent register. | READY |
| 089 | Investigate WHAT IF trademark conflicts. | READY |
| 090 | Conduct preliminary infringement risk assessment. | NOT STARTED |
| 091 | Implement consent and data deletion controls. | VERIFIED |
| 092 | Protect existing GoBela customer and children's data. | IMPLEMENTED |
| 093 | Prevent cross-user information leakage. | VERIFIED |
| 094 | Label simulations as possibilities, not predictions. | IMPLEMENTED |
| 095 | Validate fairness and avoid deterministic profiling. | RESEARCHING |
| 096 | Complete international privacy compliance review. | NOT STARTED |
| 097 | Complete security and access-control testing. | IN PROGRESS |

## Phase 11 — Adoption and real-world validation

[Next actions](NEXT_ACTIONS.md), [Risks](RISK_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 098 | Identify why existing GoBela users return or leave. | NOT STARTED |
| 099 | Discover real unmet needs through voluntary research. | READY |
| 100 | Define the initial WHAT IF target audience. | RESEARCHING |
| 101 | Test usefulness with consenting users. | NOT STARTED |
| 102 | Measure successful real-world outcomes. | NOT STARTED |
| 103 | Measure repeat usage and user trust. | NOT STARTED |
| 104 | Validate sustainable operating costs. | RESEARCHING |
| 105 | Release gradually within GoBela. | BLOCKED |
| 106 | Validate results before international expansion. | NOT STARTED |

## Phase 12 — Long-term scientific exploration

[Blueprint](MASTER_BLUEPRINT.md), [Research](RESEARCH_REGISTER.md)

| ID | Work item | Status |
| --- | --- | --- |
| 107 | External digital memory and identity. | NOT STARTED |
| 108 | Digital twins and parallel lives. | NOT STARTED |
| 109 | Digital teleportation of digital identity and context. | NOT STARTED |
| 110 | Brain-computer interfaces. | NOT STARTED |
| 111 | Human behavioural signal interpretation. | NOT STARTED |
| 112 | Multisensory digital experiences. | NOT STARTED |
| 113 | Collective intelligence across generations. | NOT STARTED |
| 114 | Digital economies and value exchange. | NOT STARTED |
| 115 | Long-term preservation of human knowledge. | NOT STARTED |
| 116 | Assess scientific feasibility and limitations continuously. | RESEARCHING |
