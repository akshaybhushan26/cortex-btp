# Cortex mobile · 28 December 2026

The four tabs share a workspace selection. Home continues the selected session and shows recent changes. Use the workspace name in Chat, Memory or Library to switch projects. The chart at the top of Home opens Memory evaluation. Settings controls appearance, haptics, account configuration when available, and demo management.

## Screen comparison

These are Expo web captures using Chrome at 393 × 852 with disposable research data. Pairing was checked at 375 × 812. No screenshot contains a pairing code. Dark and light modes use the same content.

| Flow | Earlier UI | Revised UI |
|---|---|---|
| Home | [Empty](screens/before-home.png) | [Start](screens/start.png) · [Active](screens/home.png) · [Dark](screens/home-dark.png) |
| Chat | [Conversation](screens/before-chat.png) | [Empty](screens/empty-chat.png) · [Conversation](screens/chat.png) · [Dark](screens/chat-dark.png) · [Evidence](screens/evidence.png) |
| Memory | [List](screens/before-memory.png) | [Decisions](screens/memory.png) · [Review](screens/review.png) · [Timeline](screens/timeline.png) |
| Library | [List](screens/before-library.png) | [Notes and bookmarks](screens/library.png) |
| Research | [Metrics](screens/before-evaluation.png) | [Evaluation](screens/evaluation.png) |
| Connection | | [Pairing](screens/pairing.png) · [Settings](screens/settings.png) |

## Design review

The previous screens assigned similar weight to primary actions, metadata and navigation. Memory showed a superseded candidate and a prior confirmed decision with nearly identical labels. The new explorer separates effective decisions from earlier candidates. A promoted suggestion can have multiple sources. The confirmation view uses the most recent linked message at or before the effective timestamp, and the timeline retains the original suggestion. Earlier chat replies carry a change notice if their evidence has since ended.

The theme and shared components live in apps/mobile/theme.ts and ui.tsx. Appearance and haptics persist in Expo SQLite on native and local storage on web. No project data or pairing codes are written to these preferences. The settings and evaluation panels are in panels.tsx. Metro includes the recorded synthetic results for an offline fallback. The dashboard reads the API summary when available. Individual bundled outcomes are only shown for matching summary metrics. The data files and evaluation code are unchanged.

## Reproduce the walkthrough

Build the web preview with `cd apps/mobile && npx expo export --platform web`. From the repository root, run `node mobile-demo.cjs` with Chrome installed. It uses ports 8011 and 8090 and a temporary database. Use `CORTEX_SCREENSHOTS=1 node mobile-demo.cjs` to update the main walkthrough captures, or set CORTEX_WIDTH and CORTEX_HEIGHT to test another viewport. The pairing page uses the separate phone launcher. Keep the PIN out of screenshots and logs.
