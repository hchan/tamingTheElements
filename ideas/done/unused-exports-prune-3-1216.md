---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune more unused exports in hud, fx and views (pass 3)

Third pass of unused-exports-prune-1216. Scan (`.scratch/unused-exports-prune-3-1216/scan.mjs`: identifier-to-file index over src, tests, tools, docs, e2e, md, excluding ideas) found 178
exported const/function/interface/type symbols in src/game/hud, fx, views and src/ui whose name appears in no other file (before: 178; after: 153). 25 lost the `export` keyword (each used inside
its file; typecheck, eslint, depcruise and 24 sibling test files, 204 tests, pass). No unused-exports baseline or guard test exists in the repo, so none was lowered. Picked every 7th candidate;
src/ui had none in the picked set.

| File | Symbol |
|---|---|
| src/game/fx/ability-aura-view.ts | AbilityFxProbe |
| src/game/fx/ability-motion-view.ts | MotionViewProbe |
| src/game/fx/ash-maw-paint.ts | MawPose |
| src/game/fx/cc-view.ts | CcFxProbe |
| src/game/fx/danger-view.ts | DangerBox |
| src/game/fx/dust-devil-paint.ts | DevilPose |
| src/game/fx/frost-rim.ts | FROST_RIM_INNER |
| src/game/fx/gem-view.ts | GemViewState |
| src/game/fx/hero-grade.ts | HeroGrade |
| src/game/fx/hit-feel.ts | CoreFrame |
| src/game/fx/idle-aura-look.ts | TierCaps |
| src/game/fx/magma-vent-paint.ts | VentPose |
| src/game/fx/pop-word-style.ts | PopWordStyle |
| src/game/fx/status-fx-view.ts | StatusFxProbe |
| src/game/fx/status-ring.ts | RingMote |
| src/game/fx/super-view-parts.ts | RunnerParts |
| src/game/fx/terrain-stage-layout.ts | FrameRect |
| src/game/fx/terrain-view-frame.ts | TerrainLayers |
| src/game/fx/void-floor.ts | VoidRing |
| src/game/fx/zephra-fx.ts | SkitterFx |
| src/game/hud/bench-heal-notice.ts | BenchHealView |
| src/game/hud/hud-combo-probe.ts | ComboProbeSrc |
| src/game/views/character-view-parts.ts | GLOW_TINT_BY_SPRITE |
| src/game/views/character-view-parts.ts | BRIGHT_AURA_ALPHA |
| src/game/views/pose-layer-hit-confirm.ts | HurtRequest |
