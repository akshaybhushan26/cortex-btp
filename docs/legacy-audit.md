# Engineering review · 27 December 2026

## Scope

The selected Cortex_BTP directory was empty. The user requested a new project here. The available reference was Cortex_Phase1_Report.pdf, particularly chapters 3–4 and Appendix 1, Table VII, plus the requested 29 December flow. No December implementation or separate acceptance specification was available. This review covers the new repository. The earlier SwiftUI prototype in Projects/Cortex remains separate and unchanged.

## Implementation status

| Requirement or risk | Implementation and checks |
| --- | --- |
| Project creation, conversations and navigation | Each project starts with a chat. Sidebar switching, reopening source messages and history links exercised in Chrome. Project and chat IDs checked together on the server. |
| Formation and provenance | Only explicit form submissions create decision events. Each points to a user message with conversation and UTC timestamp. Questions and saved assistant responses cannot update decisions. |
| Revision and consolidation | The highest event ID per decision defines current state. Earlier events remain immutable through the API. Duplicate active topics, stale versions and unchanged replacements are rejected. No automated semantic consolidation. |
| Retrieval | Current answers cite the latest source. Historical answers link the chain newest first. Exact question templates disambiguate overlapping topics. Other queries use normalized phrase matches and English history cues. Unknown or multiple matches abstain. |
| Lifecycle | Archive removes the chain from recall. Earlier answers are snapshots and the UI marks superseded or archived evidence. Archive is neither erasure nor automatic forgetting. |
| Persistence and API | Python HTTP server, same-origin JSON POST /api and SQLite. Transactions cover message and event writes. Foreign keys, active-topic uniqueness, rollback, project isolation and restart tested. No external API or provider dependency. |
| Hardcoding and mock data | No preloaded records, model calls, fake metrics or canned decision values. Response formatting, routing, hints and abstentions are deterministic. Test fixtures are isolated. |
| Security boundary | Loopback only. Host, origin, media type and body size checks. Static file allowlist, bound SQL parameters, text-only DOM rendering and restrictive content policy. No authentication or encryption at rest. Local processes can access the API. Do not expose to a network or use sensitive data. |

## Verification evidence

All 12 tests in test_server.py passed. The Chrome test in demo.cjs passed at 1280 × 840 and 390 × 840. Each run created a project, recorded and revised a decision in separate sessions, restarted the Python server, recalled only the current value, explained the earlier choice, added a distractor, verified abstention, repeated recall, followed evidence links and checked archive exclusion. The narrow run also switched projects. These are browser viewport checks, not physical device tests.

During review, overlapping topics made generated questions ambiguous. Exact template matching and regression coverage address this. Adding a distractor exposed a test selector that targeted a collapsed card. The test now follows the opened history. The browser suite passed again after correction.

## Research limits

The implementation demonstrates a user-confirmed event history and a derived current fact. The chat provides a session boundary. There is no LLM working-context pipeline, automatic extraction, embedding search, learned routing, autonomous conflict resolution or retention policy. A question outside the supported wording may miss a synonym or match an incidental label. History questions return recorded transitions and cannot validate the premise of an arbitrary question. Each request reads the project's full decision history. Large-scale performance and concurrent multi-user operation are unverified.

The five-session scenario was known during development. Passing it establishes functional behavior on those inputs only. No comparative accuracy, token savings, latency advantage or superiority of hierarchical memory has been established. A valid comparison still requires held-out labeled sessions, the same input sequence and model budget for recent-history, flat retrieval and hierarchical variants, separate current and historical scoring, distractors and unknowns, source relevance, repeated runs and latency, token and storage measurements.
