---
date: 2026-12-31
report: "A graphics context lost just before the game was ready left a black screen with no notice"
cause: "The guard began listening at 'ready' and did not ask whether the context was already lost ([idea](../../ideas/done/graphics-lost-before-ready-1231.md))"
test: "src/game/boot/game-guard-early-loss.dom.test.ts"
screenshot: "none"
---
Found by a hunt with a fake game (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
