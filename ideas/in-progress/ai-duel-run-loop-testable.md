---
status: in-progress
added: 2026-12-17
priority: low
sim: no
size: S
---

# ai-duel: make the RACES x RACES x seeds loop testable

`tools/sim/ai-duel.ts` ran its loop at import time, so the tally was untested. Extract `runDuel(args, run = runMatch, races = RACES)` returning the `duelSummary` input, run it under an `import.meta.url` main guard, and cover it in `tests/repo/ai-duel-run.test.ts` with a stubbed `run`. CLI output stays byte-identical. No src/core, golden or baseline change.
