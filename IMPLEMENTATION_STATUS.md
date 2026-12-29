# Implementation status · 29 December 2026

## Live phone mode · 29 December 2026

The temporary SQLite walkthrough passed with real OpenAI calls using gpt-5.4-mini and text-embedding-3-small. It covered streaming, structured sensor extraction, confirmation, cross-session recall, a tentative alternative, classifier replacement history and abstention. Explicit replacements used the deterministic parser. The live phone launcher passed health, PIN and iOS bundle checks. Physical phone interaction remains unverified. These checks are separate from the recorded offline benchmark.

## Mobile redesign · 28 December 2026

See [the screen comparison](docs/mobile.md) and [the panel walkthrough](docs/demo.md). Home, Chat, Memory, Library, evaluation, preferences and pairing now share a design system. Memory distinguishes tentative alternatives from confirmed decisions, with a linked timeline and source messages. The application reads the existing API and recorded evaluation data. The redesign changed no research algorithms, database migrations or benchmark outputs.

- Expo web walkthroughs passed at 393 × 852 and 320 × 640. The test covers a synthetic project, real API writes to a temporary database, a proposed alternative, replacement and confirmation, source links, saved messages, notes, appearance, evaluation, reload and reset. These are browser dimensions.
- Strict TypeScript, ESLint, all 20 Expo Doctor checks, native and web exports, Ruff, 24 Python tests, both local database checks and the legacy browser regression passed. PostgreSQL 16 tested the core migration. PGlite tested pgvector.
- Expo Go 58.0.9 launched on the paired iPhone Air. The phone was locked at the visual check. The iOS manifest and updated bundle were served on the LAN. A separate Chrome check against the running phone API rejected an incorrect code, accepted the valid code and reached Home. On-handset pairing, keyboard layout, touch and haptics still require a hands-on check.
- Live generation and hosted Supabase remain unverified. The offline phone launcher uses the local API and trusted Wi-Fi.

## Original implementation · 27 December 2026

The original 21-section brief governs this review. The immediate deliverable is a **local, confirmation-aware demonstration**. The complete hosted product and experimental validation are unfinished.

| Area | Status | Evidence and boundary |
|---|---|---|
| Expo foundation | Verified build | SDK 58, strict TypeScript, Expo Router, TanStack Query, Zustand, four tabs, light and dark tokens, keyboard handling and safe areas. The home screen launched on an iPhone 18 Pro simulator. Android compiled only. |
| Core interaction | Verified on Expo web | Chrome at 393 × 852 exercised project creation, new sessions, explicit decisions, proposals, replacement, evidence, corrections, saved messages, linked navigation and the eight-session demo. No full native touch walkthrough or physical-device tests. |
| Workspace management | Implemented | Rename, archive, restore, delete, selection and reset. Project deletion and demo reset tested through the API. Full management UI coverage remains partial. |
| Memory | Verified for scripted examples | Independent Python models, user evidence, working context, episodic transcripts, semantic versions, proposal review, duplicate evidence, corrections, rejection and restore. Offline grammar is deliberately limited. |
| Retrieval | Partial | Eight route labels, lexical matching, optional embedding similarity, weighted ranking, current validity, historical evidence and context limits. No date-range reasoning, document answering or production-scale SQL ranking. |
| Chat | Partial | Offline templates, evidence sheet, saved messages, copy, Markdown for live answers, streaming endpoint, retry and cancellation controls. Mocked provider events and failures tested. No live OpenAI request was made. |
| Persistence and auth | Partial | SQLite for local use. PostgreSQL aggregate and projection tested on a private cluster with simulated auth roles. PGlite ran both migrations with pgvector. Hosted Supabase, user token renewal, hosted storage and service integration remain unverified. |
| Demonstration | Verified locally | Synthetic sessions replay the real engine. Reset is limited to synthetic projects. An active local API is required. No on-device chat database or synchronization. |
| Evaluation | Offline regression only | 50 synthetic questions × 4 retrieval variants. Flat lexical and full variants tied. No dense baseline or live generation study. |
| P1 | Partial | Notes, saved messages, source links, session summary API and result display. PDF ingestion, document management, advanced recap and conflict notifications deferred. |
| Remaining scope | Pending | Separate profile and account flows, device-local persistence, comprehensive native tests, automated semantic consolidation, scalable normalized storage and the proposed research experiments. P2 is out of this milestone. |

## Physical-device setup

The Mac launcher `npm run phone` starts Expo Go in LAN mode and a separate PIN-protected API. The QR page is available only on Mac loopback. The iOS manifest and bundle returned HTTP 200, the bundle contained the LAN address and no pairing code, and the protected projects route returned 401 without the code and 200 with it. The phone itself still needs a scan and connection check. The new pairing test brings the backend suite to 12 passing tests. TypeScript, ESLint and Ruff also passed after this change.

## Original milestone checks

- 23 Python tests passed, comprising 11 new backend and evaluation tests and 12 earlier browser-prototype tests.
- Ruff, TypeScript, ESLint and all 20 Expo Doctor checks passed. npm audit reported zero vulnerabilities in the mobile dependency graph at verification time.
- iOS, Android and web exports succeeded. The iOS simulator launch and the browser workflow are distinct checks.
- PostgreSQL 16 verified ownership isolation, full-text search, updates and cascade deletion. PGlite verified the vector extension and duplicate-current rollback. No hosted migrations were run.
- The earlier standalone prototype passed its five-session browser test at widths 1280 and 390 with a restart. These checks are separate from the new Expo application.

See [the audit](AUDIT.md) and [measurements](docs/evaluation.md). The project has no public deployment. Keep live generation disabled during an offline panel rehearsal.
