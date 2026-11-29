---
status: done
added: 2026-11-29
---

# Roster hero info split

sim: no | size: small | blocked-by: none

Move lines ~16-49 of src/ui/screens/roster-view.ts (heroLife, raceLabel, shortName and cache) to new roster-hero-info.ts; roster-view.ts re-exports so the 7 importers do not change. Test roster-hero-info.test.ts: team size clamped 1-3, repeat call uses cache, label formats. Tests under src/ (dom-dependent).

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-6.md.
