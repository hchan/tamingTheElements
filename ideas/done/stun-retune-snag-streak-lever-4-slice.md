---
status: done
priority: low
added: 2026-12-10
---

# Stun retune: shorter Snag root (lever 4) NO-GO, parked

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md. Built behind `SHORT_SNAG_ROOT_ENABLED = false` / `SHORT_SNAG_ROOT_PM = 500`
(data/arcade-traps.ts) with `snagRootTicks()` in snag.ts; off is byte-identical (no SIM_VERSION bump, no re-record). Tests in stun-hit.test.ts
(flag-off pin; flag-on scaling; mutation proof: flipping the default to true fails the pin and the existing "roots 60" Snag test).

Measurement (`tools/sim/control-streaks.mts 24 120 1 --level=N`, 24 seeds, SIM_VERSION 154, flag forced on locally, max game-tick streak with a Snag root):

| level | main | PM 500 (root 30) | PM 700 (root 42) |
|---|---|---|---|
| 3 Normal | 119 | 77 | 85 |
| 5 Hard | 110 | 76 | 113 |

PM 500 moves the streak past the 96 target (overshoot); PM 700 does not help Hard. Balance with PM 500 forced on: Arcade 1v1 `balance:compare`
shows no FAIL; `--team-size 2` FAILs 4 heroes (ishimi -5.4pp, kindrel +5.5pp, nykra +6.0pp, quarrak -6.5pp; tolerance 5.0pp). Verdict NO-GO:
flag parked off, no retune (a shorter root also weakens Snag itself; a value between 500 and 700 or root-ends-on-first-hit stays open).

## Remaining
- Lever 4 (super stun), root ends on first hit, `sim:match --tournament` lockShare, 2v2 life re-fit.
