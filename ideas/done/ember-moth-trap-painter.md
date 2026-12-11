---
status: done
added: 2026-12-10
priority: medium
---

# Ember Moth trap painter

Part of [signature-slot3-fiara](../brainstorm/signature-slot3-fiara.md).

- **Built:** `paintEmberMoth` in `src/game/fx/trap-paint.ts`: a scorch decal, two flapping wings (angle from `phase.t`, faster with urgency, folded small while arming), a pulsing glow core and a drifting ember trail. `TRAP_PAINTERS[TrapKind.moth]` (kind 5) now points at it instead of `paintFireBomb`. Reduced motion arrives as a frozen `phase.t`, so the pose is static. Sim unchanged.
- **Verified:** `vitest run src/game/fx/trap-paint.test.ts` (24 pass; 3 added: kind 5 uses its own painter, wing angle changes with phase, frozen phase draws an identical static pose), `tsc --noEmit`, eslint on both files, `pnpm depcruise`.
- **Not verified:** no real-game screenshot. `withSummons` is only a sim flag; no URL or dev flag turns it on in the arena (`arcadeSetup` and `demoMatch` hardcode their flags), so a headless run cannot plant a moth without an app change outside this brief. Follow-up: a dev-only `?ff=` hook for `withSummons`, then a screenshot spec.
