---
status: done
added: 2026-12-01
source: coordinator c4
sim: no
size: S
owner-decision: yes
priority: medium
---

# PC gate freeze holds all night

Evidence (measured 2026-12-01 ~23:00 MST): PC gate status state=red at sha 0af1404 (freeze on), main is 24ba772 which carries the fix for those reds, pendingSince null (no job in flight for 24ba772). `decide()` in tools/ci/pc-gate-logic.ts (~line 158) returns skip for the whole 22:30-07:00 nightly window before the "re-gate: main moved past an open red" branch, so main stays frozen all night (about 28 finished branches wait) and the nightly e2e targets the older green 2d88847 (188 commits behind).

Related done ideas: pc-gate-regate-after-fix, nightly-push-blocked-by-gate-freeze (neither covers a re-gate inside the window).

Options:
- (a) Allow one high-priority re-gate inside the window when main moved past an open red and the nightly e2e is not running on the PC.
- (b) Run that re-gate before 22:30 by making the coordinator submit it.
- (c) Accept and document the overnight freeze.

Recommendation: (a), only if it does not delay the nightly e2e. The owner decides, because the window is an owner rule.

Test idea: a `decide()` unit case (night, open red, main moved) asserting the chosen behaviour.

Resolution: option (a) built. decide() re-gates an open red inside the window from 01:00 when the nightly is idle (REGATE_IN_WINDOW_FROM_H). Owner may move the hour.
