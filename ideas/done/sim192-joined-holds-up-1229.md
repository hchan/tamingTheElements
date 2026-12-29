---
status: done
added: 2026-12-29
priority: high
size: small
sim: no
---

# SIM 192 joined changes hold up together

## Goal

SIM 192 joins rule changes that were each tested alone (Run boost and stun break, slow, rest and wall-shot fixes,
area damage on minions, the 3v3 life re-fit). Check headless that they hold up together under random play, rollback
and replay.

## Files

- `src/core/sim/systems/arcade/team-fights-rules-kit.ts`: `playFight` takes options (setup, players, no nudge, extra
  check), a `runner` player that leans on Run, traps and supers, and the assist reset check reads 1v1 (no assist block).
- `src/core/sim/systems/arcade/team-fights-rules.test.ts`: one new case.

## Outcome

No game fault found. No sim, golden or balance change.

Kept test: `src/core/sim/systems/arcade/team-fights-rules.test.ts`, "random fights that lean on Run, stun break and
Mote Swarm keep the same rules" (1v1, 2v2, 3v3, about 5 s).

One-off runs on 2026-12-29 (measured, scripts not kept), all with no rule broken and every match ended:

- 600 random team-size 1 to 3 fights with state edits and in-place rollback, and 300 with random rosters and no edits.
- 200 matches recorded, serialised and played back.
- 90 two-peer rollback matches over lossy links, with no disagreement.
- 300 passive or one-style matches, each with exactly one result.
- 150 Wispera mirror fights; 14 times a mote broke on the tick its owner was knocked out.

Not checked: browser and keyboard input, balance and life values, a stun break on the exact tick a round ends (never
turned up; the refusal cases for Snag, tag and foe Super are in `run-stun-break.test.ts`).
