---
status: done
added: 2026-12-15
priority: low
---

# Split the results screen out of flow-screens

Moved `resultsScreen`, `appendStatusBlocks`, `appendResultBody`, `persist` and `RETRY_SAVE_ID` from `src/game/app/flow-screens.ts` into
`src/game/app/flow-results.ts`. flow-screens re-exports `resultsScreen` and `RETRY_SAVE_ID`, so importers are unchanged. flow-screens is now about 345 lines.
Pure move, no behaviour change.
