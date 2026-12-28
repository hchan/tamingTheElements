---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Gem descriptions and the air patch lesson now say what the simulation does

## Goal

The gem power-up descriptions, the orb line, the per-hero ability lessons and the general practice lessons say what
the simulation really does.

## Files

- src/game/platform/gem-guide-info.ts
- src/game/app/gem-powerups.ts
- src/game/app/tutorial-steps.ts
- src/game/app/gem-guide-info.test.ts
- src/game/app/tutorial-steps.test.ts
- tests/repo/gem-words-match-rules.test.ts
- tests/repo/no-dom-imports-in-tests.test.ts

## Progress

- 2026-12-28: claimed.
- 2026-12-28: five wrong sentences fixed (four gem descriptions, lesson 10). No hero lesson needed a change.

## Outcome

Fixed: Splitting shards (any water shot, splits where it ends), Tidal slow (halves speed for 2 s), Quake step (only
near the foe), Pulling gust (every hit, not only shots) and the air patch lesson (only other elements' shots bend,
downward). Tests: tests/repo/gem-words-match-rules.test.ts plays each rule, with the lesson sentence pinned in
src/game/app/tutorial-steps.test.ts. The no-dom-imports allowlist also gained guide-data and ability-text, which the
merged help-words-match-rules test already imported.
