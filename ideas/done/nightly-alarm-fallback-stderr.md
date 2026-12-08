---
status: done
added: 2026-12-01
source: scout-c4-detect
---

# nightly-alarm-fallback-stderr

files: tools/ci/nightly-alarm.ts, tests/repo/nightly-alarm.test.ts

goal: fileAlarmWriter (tools/ci/nightly-alarm.ts) writes nothing when notifyFile() returns null (no HOME, no override) and swallows append errors in an empty catch, so a not-run or lost nightly alarm can vanish. On either path write the alarm line to stderr (prefixed `nightly-alarm: undelivered:`) so the launchd log still holds it.

test: tests/repo/nightly-alarm.test.ts: with env {} and with an unwritable notify path, expect the line on stderr; fails today (silent).

acceptance: no alarm line is dropped without a stderr copy.

sim: no / size: S
