---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The red detector raises one alarm for a real gate gap, not one for every commit the gate never ran on

## Goal

`detect:tick` held about 975 open `gate-no-verdict:<sha>` reds, which buried real alarms, and its log had grown to 409 MB because every tick printed every key.

## Files

- tools/ci/detect-logic.ts
- tools/ci/detect-tick.ts
- tools/ci/red-inbox.ts
- tests/repo/detect-logic.test.ts
- tests/repo/detect-tick.test.ts

## Acceptance

- A commit inside a merged branch, or covered by a verdict on a later main tip, is not red.
- A real gate gap is one key, and the 2026-12-01 incident stays red.
- The old keys close on the next tick, and the log line lists at most 10 keys.

## Outcome

Cause: the snapshot listed every commit reachable from main in 3 days (1739, of which 165 are first-parent), and the rule wanted a verdict on each exact sha, while the gate only runs on main's tip about hourly. Fix: the snapshot is main's first-parent history, a pass or red verdict covers its commit and every earlier one, and any overdue gap is the single key `gate-no-verdict:main`. The key stays open until no commit is overdue. `closeKeys` closes the old keys in one append, and the tick log prints the totals and the first 10 keys. Tests: `tests/repo/detect-logic.test.ts` and `tests/repo/detect-tick.test.ts` (11 cases failed on the old code). On the real data of 2026-12-28 the new rule gives no red, and a tick on a copy of the inbox closed all 975 keys (about 121 KB once, then nothing). The existing 409 MB log is not truncated.
