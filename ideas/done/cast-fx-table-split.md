---
status: done
added: 2026-11-29
---

# Cast fx table split

sim: no | size: small | blocked-by: none

Move the per-frame cast table (src/game/fx/ability-aura-view.ts ~161-188) and spawn rules (~199-208) to new cast-fx-table.ts. Tests cast-fx-table.test.ts: which casts show a word, cooldown keys unique and not colliding with HEAL/SNAG keys, roll/hurl impacts scheduled at the right future tick. Run only after pop-word-style-helper has merged (same file).

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-6.md.
