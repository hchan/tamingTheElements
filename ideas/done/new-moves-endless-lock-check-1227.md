---
status: done
added: 2026-12-27
priority: high
class: bug
---
# Searched the new moves for endless locks and endless safety: none found

## Problem

Orbs, guard feint / cast abort, combined team moves (delayed hyper) and partner assist went live separately
since 2026-12-24, beside traps and Snag. Each was measured for win rate; nobody searched for abuse of them
together: an opponent who never gets a free tick again, or a player who can never be hurt.
Counter swap is still off (`COUNTER_SWAP_ENABLED` false), so it is not part of the live game.

## Findings (2026-12-27, SIM_VERSION of that day)

No endless lock and no endless safety turned up.

| longest | game ticks | 50 Hz ticks with hit-stop and freezes | setup |
|---|---|---|---|
| lock, 1v1 | 72 (1.44 s) | 170 | hyalia wall `[b af super]`, delay 10, mash, victim holds guard |
| lock, 2v2 | 72 | not the longest | hyalia+treenoc wall `[trap b super bf]` |
| lock in real time, 1v1 | 68 | 188 | kindrel wall `[b af]`, delay 0, victim guards on every free tick |
| lock in real time, 2v2 | 69 | 189 | quarrak+fiara wall `[trap elem tag super]`, delay 10, mash; a dash escapes it |
| untouchable, 1v1 | 81 (1.62 s) | 195 (209 with `[b b a]` mid) | sindarosa wall `[b super]`, delay 4, mash |
| untouchable, 2v2 | 83 | 193 | sindarosa+echo wall `[bf super assist]` |

Untouchable stays under one fade (150 game ticks). Stretches over 3 s only exist when hit-stop and Super freezes
are counted, during which both players stand still. Cast abort does lengthen plain strings, up to the stun cap:
kindrel `[b af]` 68 game ticks and 41 % against `[b a]` 50 and 32 %.

### Real finding: repeated Supers are one lock

The next Super starts while the victim is still stunned by the last one. All of them land in one combo: the stun
cap keeps the stun short, the Super freeze covers the rest, and the damage is not limited.

Loops (full meter, fighters 8 px apart, a passive victim; "wait" means the next press comes when ready again):

| setup | command loop | life lost | lock, wall / game ticks |
|---|---|---|---|
| fiara vs pax, mid | `super`, wait (presses at t0, t69, t138) | 88 % | 153 / 59 |
| fiara vs pax, mid | `super`, `elem` (Orbs Ember), wait | 100 % | 159 / 65 |
| brazgor+echo vs pax+rokcore, wall | `super` pressed again and again, 6 ticks apart (delayed hyper) | 100 % | 98 / 24 |

- By meter for the three rows: 1 bar 44 / 44 / 61 %, 2 bars 71 / 77 / 100 %, 3 bars as above.
- Over 60 % in 1v1 at 3 bars with plain `super`: brazgor 95, fiara, lavax, sindarosa 88, kindrel 85, vortigal 67,
  cyclonius, echo, wispera, hyalia 63. At 2 bars: brazgor 76, fiara, lavax, sindarosa 71, kindrel 68.
  One bar never passes 47 % in 1v1 or 62 % in 2v2.
- Escapes, replaying the same attacker commands: every single answer (8-way dash, 8-way run, guard, parry, Super,
  tag, elemental, Cleanse, Charge, weather, attack) from every start tick up to 40 after the lock began. Once the
  first hit lands none changes
  the result, with or without victim meter. A dash held from before the first press makes the Super miss, but that
  is a guess; dash, run or the victim's own Super begun after the press (during the freeze) change nothing.
- Plain `super` alone is enough, so this does not depend on the new moves (not re-run on an older build). Ember and
  the delayed hyper make it worse: a full-life hero dies within 24 game ticks.

Proposed smallest rule change: limit what Super hits can add to one combo. In `sim/systems/arcade/hit.ts`, for an
unguarded Super hit, take at most what is left of 650 per mille of the victim's max life after the combo's damage so
far (`ArcadeT.comboDamageQ4`, already tracked and cleared when the combo ends, so no new state). Every single 1-bar
Super keeps its damage. It also trims the delayed hyper, which is meant to hit hard, so the number needs a choice.
Needs a SIM_VERSION bump and re-recorded goldens and baselines. Tracked separately, see the Outcome.

`tests/repo/super-chain-one-lock.test.ts` holds it as `it.fails`; turn it into `it` with the fix.

## Not covered

- Loops longer than 4 moves (most were 2), delays other than 0, 4, 10 and 25 ticks, frame-exact timing.
- Victims other than pax (1v1) and pax+rokcore (2v2); one partner per hero; no 3v3.
- Victim answers are fixed policies: 5 of them in the search, 10 when replaying the longest loops, and one switch
  of answer in the Super replays. A player mixing several escapes could do better.
- One seed; runs of 16 s; meter and Orbs start full; no pre-laid traps beyond the loop; no apocalypse window.
- The 4-move loops were found by random search and mutation, not exhaustively.

## Files

- `tools/sim/lock-run.ts`, `tools/sim/lock-search.ts` (the search; read-only use of `src/core`)
- `tests/repo/super-chain-one-lock.test.ts`

## Test

A deterministic scripted search: short command loops against a victim that tries escapes, per hero, 1v1 (wall and
mid-arena) and 2v2 with assists. It records the longest stretch with no free tick, the damage in it, and the longest
stretch the attacker cannot be hurt. `pnpm exec tsx tools/sim/lock-search.ts 1v1|2v2 <out.json>` repeats it.

## Acceptance

- One lock of repeated Supers takes no more than 65 % of a life (the `it.fails` test passes as `it`).
- The longest lock and untouchable stretch stay short (the pin in the same file).

## Outcome (2026-12-27)

Done: the search ran and found no endless lock and no endless safety. Pinned by `tests/repo/super-chain-one-lock.test.ts`.
The one real fault, several Supers taking a whole life in one combo, is held there as `it.fails` and is fixed under
[super-chain-damage-cap-1227](../brainstorm/super-chain-damage-cap-1227.md).
