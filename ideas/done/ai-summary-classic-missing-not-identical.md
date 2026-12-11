---
status: done
priority: low
added: 2026-12-08
---

# ai:summary reports missing Classic data as identical

`pnpm ai:summary <a> <b>` prints "Classic (s2 + s6) identical ... true" when both dirs lack or have corrupt classic-s2/s6.json, because both
signatures are `missing|missing`. Fix: `classicVerdict(x, y)` returns an `n/a (... missing in <dir>)` verdict when any of the four files
is missing, and compares only when all four loaded. Files: tools/sim/ai-variety-summary.ts, tests/repo/ai-variety-summary.test.ts.
