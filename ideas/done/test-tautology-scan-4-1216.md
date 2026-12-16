---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 4

Scope: tests/repo files not touched in passes 1 to 3 (not mutation-probes). Lone `length > 0`, `toBeTruthy` checks replaced with content checks.

| file | fix |
|---|---|
| tests/repo/splash-urls.test.ts | urls match `^img/splash/\S+\.(png\|webp\|jpg)$` |
| tests/repo/evidence.test.ts | each block reason starts with a check name or ledger |
| tests/repo/nightly-status.test.ts | `exitReason` matches the known reason texts |
| tests/repo/team-weakness-args.test.ts | stdout mentions fiara |
| tests/repo/picker-wide-css.test.ts | block contains the `#menu #arcadePick` rule |
| tests/repo/portrait-rig.test.ts | sheet url ends `.png` |
| tests/repo/pool-lock-verdict-claim-age.test.ts | SHARED_FILES holds REPO-MAP and path-shaped names |
| tests/repo/gate-pure-consts.test.ts | NEUTRAL plain entries are path-shaped |

Proved red by mutation: an `exitReason` text emptied, an evidence reason reworded, a SHARED_FILES entry given a space. The other five are tightenings, not proved red.
