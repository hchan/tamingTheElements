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
- `src/game/scenes/arena-pause.ts`
- `src/game/scenes/arena-pause.test.ts`
- `src/game/scenes/leave-window.dom.test.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/app/arcade-survival.dom.test.ts`
- `src/game/app/survival-whole-run.dom.test.ts`
- `ideas/done/survival-whole-run-1228.md`
- `src/game/platform/ability-text.ts`
- `src/game/platform/cleanse-info.ts`
- `src/ui/screens/ability-lessons.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/help-guide.ts`
- `src/ui/screens/help.ts`
- `src/ui/screens/hero-info.ts`
- `src/ui/screens/race.ts`
- `src/ui/screens/signature-traps.ts`
- `src/ui/screens/signature-traps.test.ts`
- `src/ui/screens/help-magic.dom.test.ts`
- `src/ui/screens/help.dom.test.ts`
- `src/ui/screens/info-screens.test.ts`
- `src/ui/screens/race-words.test.ts`
- `src/ui/screens/race.dom.test.ts`
- `src/ui/misc-5-mutation-probes.test.ts`
- `tests/repo/help-words-match-rules.test.ts`
- `ideas/done/help-words-match-rules-1228.md`

## Progress

- 2026-12-28: claimed.
- 2026-12-28: five wrong sentences fixed (four gem descriptions, lesson 10). No hero lesson needed a change.

## Outcome

Fixed: Splitting shards (any water shot, splits where it ends), Tidal slow (halves speed for 2 s), Quake step (only
near the foe), Pulling gust (every hit, not only shots) and the air patch lesson (only other elements' shots bend,
downward). Tests: tests/repo/gem-words-match-rules.test.ts plays each rule, with the lesson sentence pinned in
src/game/app/tutorial-steps.test.ts. The no-dom-imports allowlist also gained guide-data and ability-text, which the
merged help-words-match-rules test already imported.
