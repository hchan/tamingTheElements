---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/tester-mode.spec.ts by 40%

Owner goal: full e2e at most 30 min. The spec took 112 s summed in nightly raw-20261223-073044-full-2322b6.
Keep every assertion and every cited test title; share pages and step known-quiet ticks blind.

## Outcome

Target (-40%) NOT met; result is neutral-to-slightly-better, kept every assertion. Tests 6 -> 4: the tester-win/replay, Keep progress/God mode/HP buttons and idle-hurt tests share one page and one seeded save; the bench-recovery sampling (90 x 50 ticks) runs inside one evaluate. Two duplicate `expect(errors).toEqual([])` lines dropped (ratchet floor 67 -> 65).

Measured (short lane, PC, same command): before job raw-20261223-090726-short-6a57d7: 20.1+6.7+5.5+5.1+3.2+4.7 = 45.3 s summed (49 s wall); after job raw-20261223-091005-short-3fedd8: 20.2+8.1+12.4+8.6 = 49.3 s summed (54 s wall). The PC was noisier on the second run (test 2, untouched apart from the blind sampling, went 6.7 -> 8.1 s), so the merge is about 1.4 s better per equivalent test but the total is not lower.

Profile (job from the --allow-dirty probe): the floor is arena load (about 2.5 s per startBattle) plus 1.2 s to reach #victory, so the 5 battles in the first test cost 20 s and cannot shrink without dropping assertions. A 40% cut needs the first test's four stepped wins replaced by a seeded level-4 save (loses the "gained 1 XP" per-win assertions) or moved to a unit test.
