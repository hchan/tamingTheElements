---
status: done
added: 2026-12-23
size: M
priority: high
sim: no
class: chore
---

# E2E boot: skip packs the arena never uses in test builds (slice S2 of e2e-30min-cheaper-boot-1221)

Goal: in dev/test builds that boot straight into a match (?ff=arenaDemo, ?ff=play, ?hero=) Preload skips the map pack and any menu-only art; later scenes load them on demand. Production unchanged.
Files: src/game/assets/load-list.ts, src/game/scenes/Preload.ts, a unit test next to load-list-audio-defer.test.ts.

## Outcome

Done, in test builds only. `arenaPacksOnly(testBuild, search)` in src/game/assets/load-list.ts: `?ff=arenaDemo`, `?ff=play`, `?hero=` and `?foe=` boots skip the 23 `map:*Large` portraits (nothing in the Phaser scenes draws them: the KO collapse loads its own file, cinematics use non-Large keys, Board uses no manifest texture). Opt-outs: `?ff=allpacks`, `?ff=cinematicDemo`, `?ff=boardDemo`. Production unchanged. Pinned by src/game/assets/load-list-arena-packs.test.ts. No on-demand loader needed: no scene reads a Large key.
Measured (PC, boot-profile.spec.ts, 3 arena boots, base already has S3 audio defer): img/map pack 50 files / 6578 KB -> 27 files / 1831 KB (-4.7 MB of about 24 MB). Wall time not demonstrable above noise: arenaViews before 2084/1616/2987 ms (job 20261223-080619-short-b9d022), after 1966/1730/1868 ms (job 20261223-083055-short-fe4ffa; first after-run 20261223-081734-short-ec015c was 3202-3788 ms under PC load with scripts.fetchEnd 2.5-3.2 s). The runs also differ in scripts.count (41 before, 51 after), so the before/after server builds are not the same shape; treat the saving as bytes saved, not seconds.
Specs run after the change: smoke 12 passed (job 20261223-083223-short-65b8bf); boot-profile, victory-still, versus-hero-pick, tutorial-hero-drill, ko-fx-shot, display-size 23 passed (job 20261223-081734-short-ec015c).
