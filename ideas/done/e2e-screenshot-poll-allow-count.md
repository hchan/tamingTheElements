---
status: done
priority: low
added: 2026-12-13
---

# e2e screenshot-in-poll ALLOW list counts offenders

`tests/repo/e2e-no-screenshot-in-poll.test.ts` skipped whole allowed files, so a new screenshot inside a poll or game-stepping loop in
`damage-number-shot.spec.ts` or `move-backward.spec.ts` was never checked. ALLOW is now `Record<string, {count, why}>`; an allowed file
must have exactly `count` offenders (a new one or a stale entry fails). Counts measured today: damage-number-shot 2 (two screenshot calls in one
rAF-wait loop block), move-backward 1. A self-test flags an allowed file with one extra offender. Verified: adding an `expect.poll` screenshot to
damage-number-shot.spec.ts made the test fail (found 3, allowed 2); reverted.
