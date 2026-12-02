---
status: done
added: 2026-12-02
---

# Detect-logic: one pure detector where no verdict counts as red

## Problem

On 2026-12-01 four gates produced no verdict after the last one at 16:59Z and red a946fa0 was never notified: silence was read as fine.

## Proposed fix

`tools/ci/detect-logic.ts` takes a snapshot (loaded launchd labels, job end beats, awake spans, gate events, main commits, nightly status, origin/main, fix-loop status, now) and returns RED keys in priority order. Missing or unreadable input yields `input-missing:<name>`. Ages count awake time only. Config in `tools/ci/detect.json`.

## Test

`tests/repo/detect-logic.test.ts` with fixtures in `tests/fixtures/detect/` (incident, not-run night, unloaded jobs, healthy day, lid closed). Wiring the snapshot collector and notifier is a follow-up.
