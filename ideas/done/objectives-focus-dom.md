---
status: done
added: 2026-11-29
---

# Objectives heading focus dom test

sim: no | size: small | blocked-by: none

New src/ui/screens/objectives-focus.dom.test.ts: mount objectives with a fake chapter 3 save, focus the h1 as the router does, let the save load; same h1 keeps focus and reads 'Chapter 3 Objectives'. Fails if objectives.ts show() (~101-105) replaces the heading node. Mirrors tests/e2e/a11y-focus.spec.ts:7-8.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-7.md.
