---
status: done
added: 2026-11-29
---

# Defence projectile trail split

sim: no | size: small | blocked-by: none

Move projectile trail buffer (src/game/fx/defence-view.ts ~125-128 and data part of ~280-304) to new defence-trail.ts with sample, live, forEachDot. Tests defence-trail.test.ts: grows to cap, skipped tick resets, ids >= 64 ignored, dots spaced by gap. Only one agent on src/game/fx/defence-view.ts.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-6.md.
