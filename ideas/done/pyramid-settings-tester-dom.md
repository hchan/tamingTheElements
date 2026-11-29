---
status: done
added: 2026-11-29
---

# Settings tester controls dom test

sim: no | size: small | blocked-by: none

New src/ui/screens/settings-tester.dom.test.ts covering testerControls() and cheatsButton() in src/ui/screens/settings-sections.ts (~147-193): ticking enables tester mode, applies the full preset, saves a full garrison, updates the status line; unticking shows 'Tester mode is off.'; Cheats button becomes #testerOptionsMenu / 'Tester options' and calls requestOpenTesterPanel(true), or false when already on. Replaces assertions in tests/e2e/tester-mode.spec.ts:112-134 (spec stays).

Details and line numbers: planner notes in the s-slices-5 plan (lead 1). Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md. Acceptance: new tests fail without the code they pin, typecheck, eslint of changed files, depcruise.
