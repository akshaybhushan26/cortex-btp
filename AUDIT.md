# Engineering audit · 27 December 2026

The selected repository began empty. The first implementation covered a smaller Phase 1 browser exercise. After receiving the original Cortex brief, the active target became the Expo workspace, FastAPI and independent Python memory engine. The [legacy review](docs/legacy-audit.md) applies only to port 8765.

## Findings and disposition

| Risk | Change and verification |
|---|---|
| Form-only browser flow omitted the original confirmation hypothesis | Added a distinct Expo client with a shared Python engine. Tested a tentative database change, explicit replacement and corrected value across new conversations. |
| Displayed examples could be mistaken for real findings | All eight demo turns originate from labeled synthetic inputs. Responses are produced through the engine. No benchmark numbers are embedded in the UI. |
| Proposals or model output could silently override decisions | Model candidates are forced to proposed. Explicit confirmation and corrections create effective versions. Unit tests cover rejection, duplicate evidence, a stale replacement target and mocked high-confidence extraction. |
| Conflicting writers could overwrite history | Conditional revision writes, owner filters and a PostgreSQL uniqueness check protect the active value. Stale API writes and SQL rollback tested. |
| Retrieval could expose stale facts as current | Filter validity before scoring, separate pending evidence, record replacement reasons and display changed evidence on earlier answers. Exact subject matching takes priority over a generic alias. Arbitrary English and historical dates remain unreliable. |
| Broken navigation or old form state across projects | Keyed chat and library views by selection. Verified linked messages and retrieval after edits in the Expo browser build. A test initially selected a collapsed legacy history and was corrected. |
| SDK integration and build failures | Resolved React Native ref and color types, state reset effects and generated bundle inclusion in TypeScript. Expo Doctor and all exports passed. Transitive npm overrides resolved reported advisories. |
| Service errors masquerading as assistant output | Disabled live controls without configuration. Failed provider requests do not commit partial snapshots. Template and live response modes are distinct. |
| Data or credentials crossing trust boundaries | Loopback-only local identity, bounded request size, origin and host checks, owner-scoped queries, protected local creation modes and no provider keys in mobile. Chat rejects common credential patterns. Filtering cannot detect every secret. |
| Inflated evaluation claims | Separated retrieval and shared-reader metrics, kept labels outside search, published all rows, and disclosed the lexical baseline tie, shared parser, unequal indexing cost and limited templates. |

## Risks before broader use

Use the prepared offline configuration for the panel. Local mode trusts processes on the Mac. SQLite is plaintext and soft deletion leaves evidence in transcripts. Project snapshots grow with history. Server-side rate limiting is process-wide. Remote deployments require authentication, TLS, account lifecycle handling, stronger quotas and operational review. A model can still misinterpret supplied context. No live generation, hosted auth, document ingestion or production security assessment was completed.

The [implementation matrix](IMPLEMENTATION_STATUS.md) separates verified behavior from pending work.
