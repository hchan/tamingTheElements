---
status: done
added: 2026-11-29
---

# Settings import status dom test

sim: no | size: small | blocked-by: none

New src/ui/screens/settings-import.dom.test.ts: fake successful import with window.confirm true shows 'Save imported.'; confirm false shows 'Import cancelled.'. settings.ts:216, settings-sections.ts:59-80. Faking a selected file in happy-dom may be fiddly; stop and report if so. Mirrors tests/e2e/settings-save.spec.ts:39-45.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-7.md.
