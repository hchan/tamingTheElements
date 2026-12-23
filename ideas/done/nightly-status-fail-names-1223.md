---
status: done
added: 2026-12-23
sim: no
size: S
priority: high
---

# Nightly push status names every failing test, not only the last 40 output lines

On 2026-12-23 four tests in three files timed out in `gate:commit`, but `gateTail` keeps only the last 40 lines, so failures 1 and 2 of 4 were lost
(see [nightly-not-pushed-2026-12-23](nightly-not-pushed-2026-12-23.md)). Add a pure helper that extracts the ANSI-stripped vitest FAIL lines and
their `path:line` locations (de-duplicated, capped at 30), store it as `gateFails` on the push status and print it in `nightly:status`.
Test: tests/repo/nightly-gate-fails.test.ts.

## Outcome

Done: `gateFails` (tools/ci/nightly-gate-fails.ts) is stored on the push status and printed by `nightly:status`; test tests/repo/nightly-gate-fails.test.ts.
