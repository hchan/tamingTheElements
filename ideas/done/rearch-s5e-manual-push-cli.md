---
status: done
added: 2026-11-30
---

# push:main CLI, skill and pre-push hook on pushToMain

## Problem

The push-to-main skill still ran a hand-made `git push origin T:main`, bypassing the single pusher's lease and ancestor re-check.

## Proposed fix

`tools/ci/push-main.ts` + `push:main` script: one full-hex sha argument, refuses non-main or dirty checkout, calls `pushToMain(d, sha, 'manual push:main')`, prints kind/lease/reason, exit 0/2/3/4/5/6 per kind, never forced. Skill step 3 uses it.

## Test

`tests/repo/push-main.test.ts` (arg parsing, exit map, refusals leave origin untouched, push shape, script and skill wiring).

## Findings

- No pre-push hook exists (no .githooks, .husky or core.hooksPath), so none was added.
- Not covered: tags and Pages dispatch remain skill steps 4 and 5.
