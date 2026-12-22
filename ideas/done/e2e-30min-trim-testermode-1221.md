---
status: done
added: 2026-12-21
priority: high
---

# E2E 30-minute trim: tester-mode.spec.ts

Owner priority (2026-12-20): full e2e at 30 min or less. Measure tester-mode.spec.ts on the PC, trim with fastAnnounce, lean=1, shared pages and state waits; keep only if the mean of two after-runs is at least 15 percent below before.

## Outcome

Reverted; numbers only. The `fastAnnounce` and `lean` flags do not exist in this tree yet, so only structural trims were possible. PC short lane, 6 tests, per-test seconds:

| run | chapter-1 capture | tester 3 heroes | win/replay | keep progress | god off | pause | sum |
| --- | --- | --- | --- | --- | --- | --- | --- |
| before | 21.8 | 7.1 | 5.6 | 4.8 | 3.7 | 4.4 | 47.4 |
| after (bench loop in one evaluate) | 21.0 | 6.1 | 4.8 | 5.3 | 3.7 | 4.3 | 45.2 |

About 5 percent, under the 15 percent bar (PC noise is about 3 s per test), so the spec is unchanged. The cost is the four stepped battle boots in test 1 (about 21 s); only a lean/fast-boot flag would cut that. No spec changed, so no new test path (not a bug idea).
