---
status: done
added: 2026-11-29
size: S
---

Status: blocks the view-side tracker slice of cc-dr-view-indicator.

# Export CC_DR_RESET_TICKS from the src/core barrel

`CC_DR_RESET_TICKS` (src/core/data/arcade.ts) is not re-exported by `src/core/index.ts` (line 74 exports CcBucket, CcEnd, CcKind, CcResist, DAZE_*, DOWN_TICKS, ICED_TICKS, SILENCE_TICKS only). The `src/game/hud/cc-dr-tracker.ts` reducer (ward expires length + CC_DR_RESET_TICKS after start) must import it from the barrel (no deep imports, no duplicated constant).

- Slice (append-only to src/core/index.ts, sim: no, size XS): add `CC_DR_RESET_TICKS` to the line-74 export list. Also confirm `SimEvent` and `SimEventKind` are reachable (they are, via `export * from './sim/events'`).
- Then rerun WP cc-dr-view-indicator (tracker slice): new src/game/hud/cc-dr-tracker.ts and its test, fed by ccStarted{level, cc, ticks} and ccResisted{reason immune}.
