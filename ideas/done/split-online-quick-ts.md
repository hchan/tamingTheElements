---
status: done
added: 2026-11-30
sim: no
size: S
---

# Split online-quick.ts (499 lines)

Goal: move the open-games (live lobby) wiring, `startLive` (about 35 lines), out of `src/game/app/online-quick.ts` into `src/game/app/online-quick-live.ts`; behaviour unchanged.

Files: `src/game/app/online-quick.ts`, new `src/game/app/online-quick-live.ts`.

Acceptance: typecheck, eslint of changed files, depcruise, existing online-quick*.test.ts and *.dom.test.ts green.
