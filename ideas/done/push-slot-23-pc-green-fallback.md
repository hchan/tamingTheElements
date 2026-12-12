---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
---

# Push slot 23 falls back to the newest PC green

Owner order: the nightly deploys at 23:00, 02:00 and 05:00. Slot 23 needed a tonight precheck row AND a PC gate green at that exact sha, which is unreachable while the PC gate is red or frozen (the precheck skips 22:30-07:00).

Fix: `pickSlot23Sha` (tools/ci/push-slot-pick.ts) takes the precheck-green sha when the PC gate is green at it, else the PC `lastGreenSha` when on main, a descendant of origin/main, not already on origin and at most 48 h old. The 100 min precheck wait is skipped when such a candidate exists. Tests: tests/repo/push-slot-pick.test.ts, tests/repo/push-slot-23-fallback.test.ts. Doc: OPTIMISTIC-CI.md cadence row.

Result (2026-12-11): done, merged as d53f7cbca; tests/repo/push-slot-pick.test.ts and push-slot-23-fallback.test.ts green.
