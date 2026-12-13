---
status: done
added: 2026-12-13
priority: medium
---

# coord:tick pending PC job progress

The PC line of `coord:tick` now appends `pc job: N/TOTAL tests, R/min, eta Mm` for a pending PC gate job, parsed from the `gpu:log` text by the pure
`tools/ci/coord-tick-pcjob.ts` (`tests/repo/coord-tick-pcjob.test.ts`). Silent when no job is pending or the log is unreadable; still one line.
