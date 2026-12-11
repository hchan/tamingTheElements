---
status: done
added: 2026-12-10
priority: medium
---

# Ember Moth trap painter

Part of [signature-slot3-fiara](../brainstorm/signature-slot3-fiara.md).

- **Built:** `paintEmberMoth` in `src/game/fx/trap-paint.ts`: a scorch decal, two flapping wings (angle from `phase.t`, faster with urgency, folded small while arming), a pulsing glow core and a drifting ember trail. Registered as `TRAP_PAINTERS[5]`. Reduced motion arrives as a frozen `phase.t`, so the pose is static. Sim unchanged.
- **Premise correction:** `TRAP_PAINTERS` had only indices 0-4 (no entry 5 pointing at `paintFireBomb`), and `TrapKind` has no kind 5, so the slot was added, not repointed. The "unknown kind" test now uses 6.
- **Verified:** `vitest run src/game/fx/trap-paint.test.ts` (24 pass, 3 new: own painter, wing angle changes with phase, frozen phase gives identical static draw), `tsc --noEmit`, eslint on both files, `pnpm depcruise`.
- **Not verified:** no real-game screenshot. The sim never emits trap kind 5 (no `TrapKind.emberMoth`, no data row), so nothing can show the moth in a game until the sim slice lands.
