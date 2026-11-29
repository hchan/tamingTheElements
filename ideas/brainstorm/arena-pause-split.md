---
status: brainstorm
added: 2026-11-29
---

# Split Arena pause toggle into arena-pause.ts

sim: no | size: small | blocked-by: none

Move private togglePause (about Arena.ts l.381-392) into NEW src/game/scenes/arena-pause.ts: togglePause(d: { driver?: Pick<FixedStepDriver,'isPausedFor'|'pause'|'resume'>; ended: boolean; online: boolean; keys: readonly ({releaseAll(): void}|undefined)[]; dialog?: {open(): void; close(): void} }): void; Arena calls it. Tests arena-pause.test.ts with fakes: no driver / ended / online -> no calls; running -> pause('user'), releaseAll on both keyboards, dialog.open; paused-for-user -> resume('user'), dialog.close; undefined second keyboard ok. Files: Arena.ts, the new module and its test. Plan: ~/claudetmp/plans/s-slices-6.md.
