---
status: in-progress
added: 2026-11-28
---

# status-ring "draw, stack and clear" times out every run

PC short run 2026-11-28 (main c3d6b8c): `tests/e2e/status-ring.spec.ts` "status rings draw, stack and clear" failed 4 of 4 attempts (normal and reduced motion, with retries), each at about 2.7 min, so it is consistent, not load noise. Already recorded in known-red.json (see ideas/done/status-ring-reduced-motion-tide-flaky.md for history). Next step: find what the test waits for and why it never arrives.

## Findings (2026-11-28)

Cause: nothing is missing; the test is just long (about 100 screenshots plus pixel diffs). On the PC with load around 15 it took 2.2 min (normal) and 1.5 min (reduced motion) and passed, so the old `test.setTimeout(150_000)` left almost no margin; any overlapping PC job (one full-lane job in this session was lost to overlap with a short one) pushes it past 150 s, which matches the timeouts at about 2.7 min.
Fix: timeout raised to 300 s in tests/e2e/status-ring.spec.ts. Repeat runs after the change are in the commit report.
Follow-up: once green on repeat runs, remove the entry from tools/ci/known-red.json (shared; coordinator).
