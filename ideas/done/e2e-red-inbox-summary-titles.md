---
status: done
added: 2026-12-02
---
# e2e red inbox: show the failing test title in the summary line

## Problem
Rows in e2e-red-inbox.jsonl now carry `titles` (branch fbb59619b), but nothing prints them: a person reading the inbox sees only `file:line`, not WHAT failed.

## Proposed fix
Add `redRowLine` / `e2eRedInboxLines` to tools/ci/e2e-red-inbox.ts (also runnable as `tsx tools/ci/e2e-red-inbox.ts`): `<at> <lane>/<machine> exit N file:line "<title cut to 80>" (+N more)`. Rows without titles print as before.

## Test
tests/repo/e2e-red-inbox-summary.test.ts: title shown and truncated to 80, "+N more" for several files, old row without titles has no quotes.
