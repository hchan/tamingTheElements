---
status: done
priority: medium
added: 2026-12-12
done: 2026-12-12
---

# archon-adept-minion-foundation-trap-words

## Problem

`TRAP_WORDS` and `TRAP_COLORS` (`src/game/fx/trap-fx.ts`) had no entry for trap kind 6 (`TrapKind.minion`, placeholder name 'Familiar'), so its marker showed no word and the announcer said "trap".

## Fix (done)

Kind 6: word 'Familiar', colour 0xb9a8d8 (neutral pale violet, distinct from the four element colours; the minion has no per-hero element row yet). No new art.

## Test

`src/game/fx/trap-fx.test.ts`: every `TrapKind` value has a word and colour (iterates the sim constant, so a new kind fails it), arrays match the kind count, kind 6 = 'Familiar'.

Parent: archon-adept-minion-foundation (dated line 2026-12-12 added to its OPEN list).
