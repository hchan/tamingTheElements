---
status: done
added: 2026-12-23
priority: high
class: e2e-trim
---

# Trim tests/e2e/arcade-super.spec.ts by 40% (quiet-PC time)

Owner goal: full e2e at most 30 min. Share one page across the three tests, avoid re-boots, read state blind, keep every assertion and title.

## Outcome

Goal (40%) NOT met: 31.2 s before, 28.3 s after (about 9%), same 3 tests, all assertions and titles kept (long gate, untagged).

- Before: job 20261223-090921-short-db94a1, 31.2 s (tests 7.4 / 12.4 / 8.5 s).
- After: job 20261223-093415-short-61a6d4, 28.3 s (tests 6.6 / 11.5 / 7.6 s). Change: each test opens its own page in one shared context and closes it at its end.

Findings (instrumented runs, PC): the cost is not arena boot (goto 0.1 s, waitForArena 1.1-1.4 s). It is leaving an arena: navigating away or opening the next arena costs 8-11 s (`page.goto('about:blank')` 8.2 s and 11.0 s measured, jobs of 2026-12-23 09:4x), the Phaser/SwiftShader teardown. Sharing one page therefore saves nothing (34 s, slower). Keeping pages alive and bringing the new one to front is worse (test 2 took 44.8 s, test 3 timed out at 55 s: background arenas starve the new one). Moving the real-time shake wait (2.9 s) out by casting reduced-motion first measured 45.9 s on a loaded PC (load1 10) and was reverted as unproven. Further trim needs an app-side fast teardown hook (follow-up), not spec edits.
