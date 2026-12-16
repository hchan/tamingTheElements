---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Stale TODO comment audit

`git grep -nE 'TODO|FIXME|XXX|HACK' -- src tools tests ':!tests/fixtures'` gave 14 hits in 7 files. None is a stale work marker, so no source was edited.

## Verdicts

- tests/repo/ideas-no-todo-body.test.ts:5,8,15,18: guard test about idea placeholder bodies, keeps the word as data. Keep.
- tests/repo/no-focused-tests.test.ts:20,39: `FIXME` is a regex constant for `.fixme(` detection. Keep.
- tests/repo/no-todo-in-src.test.ts:6,12,20,25: guard test for markers in src/game and src/ui (none exist). Keep.
- tests/repo/pool-check.test.ts:207: fixture body text 'TODO'. Keep.
- tools/ci/check-builder.ts:55: comment naming the done-idea TODO-body guard. Keep.
- tools/ci/pool-scaffold-idea.ts:11: scaffold template emits placeholder TODO lines on purpose. Keep.
- tools/dev/remote-run.sh:53: `XXXXXX` mktemp template. Keep.

No src/core hits.
