---
status: done
added: 2026-11-29
---

# Pop word style helper split

sim: no | size: small | blocked-by: none

Move the colour/outline ternary chain at src/game/fx/ability-aura-view.ts:426 into new src/game/fx/pop-word-style.ts plus pop-word-style.test.ts pinning HEAL label/colour/outline width, the five colour groups, and the default colour for SNAG, BITE, HURL, ROLL. Behaviour-neutral, no screenshot needed.

Details and line numbers: planner notes in the s-slices-5 plan (lead 4). Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md. Acceptance: new tests fail without the code they pin, typecheck, eslint of changed files, depcruise.
