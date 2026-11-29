---
status: done
added: 2026-11-29
---

# Router scroll-to-top dom test

sim: no | size: small | blocked-by: none

New src/ui/router-scroll.dom.test.ts: spy window.scrollTo, go #settings then #keyBindings, expect scrollTo(0,0) after each mount; heading focus uses preventScroll. Fails if router.ts:209 or keyboard.ts:54 preventScroll removed. Mirrors tests/e2e/key-bindings-top.spec.ts.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-7.md.
