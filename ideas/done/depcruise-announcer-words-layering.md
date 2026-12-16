---
status: done
added: 2026-12-16
priority: high
sim: no
---
# Fix announcer-words depcruise layering violation

`src/game/a11y/announcer-words.test.ts` imported `src/ui/forbidden-words-testkit.ts`, breaking `game-layering`.
Fix: the test inlines the four-word whole-word regex (comment points at the testkit). Rule unchanged; mutation
proof kept (Snag failed. -> Capture failed. turns the test red).
