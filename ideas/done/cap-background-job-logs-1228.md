---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A background job's log is cut back when the job starts, so it cannot grow without limit

## Goal

Nothing limited the size of `~/Library/Logs/dev.tte.*.log`; `dev.tte.detect-tick.log` reached 409 MB unnoticed. A job started
through `tools/ci/launchd/tte-run.sh` with a log over 20 MB keeps its last 1 MB (whole lines) and drops the rest.

## Files

- `tools/ci/launchd/tte-run.sh`
- `tests/repo/tte-run.test.ts`

## Outcome

- The log is found as the file open on the job's stdout (matched by device and inode in the logs folder), so no list of paths
  is kept and no other file or symlink target can be cut.
- It is shrunk in place, only when stdout is opened for append (as launchd opens it). A failed trim changes nothing about the job.
- Covered by `tests/repo/tte-run.test.ts` ("tte-run.sh log cap").
- Not covered: jobs launchd starts without `tte-run.sh` (the calendar jobs: nightly submit, collect, diagnose, report, push and
  the weekly rest runs; and the merge queue runner, whose log is in `~/claudetmp/`).
