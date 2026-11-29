---
status: done
added: 2026-11-29
---

# Tour hour card dom test

sim: no | size: small | blocked-by: none

New src/game/app/tour-hour-card.dom.test.ts: stage 0 shows 'Dawn: the air hour', stage 6 'Midnight: the water hour'; data-hour non-empty and --hourTint set. Fails if tour.ts:68 fact or :78 data-hour removed. Copy fake storage and matchMedia stub from tour.dom.test.ts. Mirrors tests/e2e/tour-hour.spec.ts.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-7.md.
