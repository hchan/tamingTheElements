---
status: done
added: 2026-12-11
sim: yes
size: M
priority: medium
---

# View signals so the dark trap painters can show live moments

The dark trap painters on main draw from static trap state only. They need extra `RenderArcade` fields in src/core/sim/view.ts (precedent: `trapOwner`, `trapLatched`):

- Magma Vent: pool stage (Lavax fireBomb `armAt < 0`) and the eruption moment ([lavax-magma-vent-painter](../done/lavax-magma-vent-painter.md)).
- Ash Maw: bite moment; the trap may vanish the same tick, so the view needs a short hold ([sindarosa-ash-maw-painter](../done/sindarosa-ash-maw-painter.md)).
- Rime Urchin: burst moment and fire-douse signal ([morblass-rime-urchin-painter](../done/morblass-rime-urchin-painter.md)).
- Resonance Chime: ring-2 fire moment ([echo-resonance-chime-painter](../done/echo-resonance-chime-painter.md)).
- Dust Devil and Gnarlroot: per their done painter ideas once merged.

Test: a view test per field (value on the moment tick, zero otherwise); flag-off view identical; SIM_VERSION and golden impact stated in the commit.

## Findings (2026-12-14, done)

View only: no sim state, no SIM_VERSION bump, no golden or balance re-record (nothing in the sim or its arrays is written).
- `RenderArcade.trapPool` (1 for a Lavax Fire Bomb with armAt < 0) and `RenderArcade.trapMoment` (TRAP_MOMENT_STRIDE ints per slot: code, hold ticks left, x, y), from `src/core/sim/view-trap-moments.ts`, a per-view tracker that diffs the trap table between game ticks (idempotent within a tick, resyncs without a moment on a round or phase change, since a round reset empties the table silently).
- Codes: erupt (armed vent becomes pool), bite (Ash Maw vanishes before its end tick), burst (Rime Urchin vanishes early), douse (the same, but a foe fire bomb or moth ended that tick over its box), ring2 (stage-2 chime gust vanishes), shove (Dust Devil cadence tick), whip (Gnarlroot cadence tick). Hold: TRAP_MOMENT_HOLD = 6 ticks; vanished traps are drawn as a ghost at their last position by `trap-view.ts`.
- Painters wired: trap-view passes pool, moment and the chime `trapRing`; `paintMagmaVentTrap` and `paintTrap` gained a trailing `erupt` param.
- Limits: shove and whip are the sim's cadence ticks only (the sim lands them only on an overlapping foe); douse is inferred from the fire bomb overlap, not from the event; a skipped read (more than one game tick between reads) can still detect a moment but shortens its hold.
- Tests: `src/core/sim/view-trap-moments.test.ts` (value on the moment tick, zero otherwise, no moment on timeout or round reset, Classic has no arcade block, sim arrays untouched).
