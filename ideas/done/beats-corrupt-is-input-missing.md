---
status: done
added: 2026-12-01
source: scout-c4-detect
---
# beats-corrupt-is-input-missing

files: tools/ci/beats.ts, tools/ci/detect-tick.ts, tests/repo/detect-tick.test.ts

goal: readBeat (tools/ci/beats.ts) returns undefined both for "never ran" and for an unreadable or corrupt beat file, so detect-tick reports a corrupt beat as plain job-stale and hides the cause. Return a distinct corrupt marker and make detect-tick emit `input-missing:beat:<label>` for it.

test: tests/repo/detect-tick.test.ts: a beat dep returning the corrupt marker yields input-missing:beat:<label>; fails today.

acceptance: corrupt beat files get their own red key; missing beats stay job-stale.

sim: no. size: S.
