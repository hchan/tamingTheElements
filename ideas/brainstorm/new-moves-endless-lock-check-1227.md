---
status: idea
added: 2026-12-27
priority: high
class: bug
---
# Search for endless locks and endless safety across the new moves

## Problem

Orbs, guard feint / cast abort, combined team moves (delayed hyper) and partner assist went live separately
since 2026-12-24, beside traps and Snag. Each was measured for win rate; nobody searched for abuse of them
together: an opponent who never gets a free tick again, or a player who can never be hurt.

## Files

- `tools/sim/**` (the search; read-only use of `src/core`)
- `tests/repo/**` (repeatable tests)

## Test

A deterministic scripted search: short command loops against a victim that tries every escape, per hero,
1v1 (wall and mid-arena) and 2v2 with assists. It records the longest stretch with no free tick, the damage
in it, and the longest stretch the attacker cannot be hurt.

## Acceptance

- Every stretch over about 3 s without a free tick, over 60 % life lost without a chance to act, or
  untouchability longer than one normal ability allows is written here with its command loop and a proposed
  smallest rule change, plus an `it.fails` test.
- If none is found, a cheap test pins the longest lock found and the idea is done.
