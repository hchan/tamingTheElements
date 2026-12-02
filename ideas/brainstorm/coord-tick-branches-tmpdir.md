---
status: idea
added: 2026-12-02
sim: no
size: S
---

# coord-tick-branches-collect test uses os.tmpdir()

## Problem

`tests/repo/coord-tick-branches-collect.test.ts:23` builds fixtures with `mkdtempSync(join(tmpdir(), 'collect-branches-'))`, against the no-/tmp rule (confirmed 2026-12-02).

## Proposed fix

Create the fixture directory under the worktree `.scratch/` (gitignored) and remove it in teardown.

## Test

The same test passes with fixtures under `.scratch/`; a grep for `tmpdir` in that file is empty.
