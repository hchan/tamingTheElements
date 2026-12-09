---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shared plural helper

`plural` was defined in src/game/hud/round-result.ts and inside `runSummary` in src/game/app/tour-summary.ts. Move it into src/game/platform/text.ts (leaf, next to `cap`), import in both, add an `it.each` test.
