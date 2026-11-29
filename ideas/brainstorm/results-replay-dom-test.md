---
status: brainstorm
added: 2026-11-29
---

# DOM test for replayButtons in results-replay.ts

sim: no | size: small | blocked-by: none

src/game/app/results-replay.ts (replayButtons) has no test. Add src/game/app/results-replay.dom.test.ts (run with pnpm exec vitest run --project dom): two buttons with ids watchReplay and downloadReplay, click calls watch, click on download calls downloadReplay (mock ./download). No src change.
