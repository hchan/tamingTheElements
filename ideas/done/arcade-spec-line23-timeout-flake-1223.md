---
status: done
priority: low
added: 2026-12-23
---

# arcade.spec.ts:23 hits the 60 s test timeout (flaky)

## Problem

arcade.spec.ts:23 hits the 60 s test timeout (flaky) in nightly sha 1692962; it passed on retry.

## Outcome

Line 23 is the first test (desktop 1280x720 Arcade touch buttons, two arena loads in one test). It is unchanged since nightly sha 1692962; the 60 s timeout there was one slow arena load on a loaded PC (it passed on retry). Current main runs it in 7-10 s: `pnpm e2e -- tests/e2e/arcade.spec.ts --repeat-each 5` gave 25 passed, 0 failed (line 23 5 of 5, 6.9-9.6 s each, about 6x headroom). No spec change; the newer trims (393a20d16, 7f686c3dd) did not touch this test, so the flake is load-related and not reproduced. Test: tests/e2e/arcade.spec.ts:23.
