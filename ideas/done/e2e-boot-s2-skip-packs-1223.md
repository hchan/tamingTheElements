---
status: done
priority: low
added: 2026-12-23
size: S
sim: no
class: chore
---

# e2e boot S2: skip unused asset packs on direct-to-arena test boots

## Problem

S1 measured the arena demo boot at 1.8-1.9 s with 207 assets (24 MB) including 50 `img/map` files (6.6 MB).

## Proposed fix

Already on main before this WP: `arenaPacksOnly` / `deferUnusedArt` (map `*Large` portraits, victory, pria, corners; e2e-boot-skip-unused-packs-1223, e2e-arena-map-pack-lazy-1223) and `loadAudioFor` (audio only with `?ff=audio`; e2e-boot-defer-audio-1223), tests in the existing load-list tests. Remaining on a direct-to-arena boot: `img/map` 27 files / 1.8 MB (the fighter sprite sheets, which any hero or foe picked at runtime needs), `img/menu` 2 files / 1.6 MB (loading key art + hero art), fx 95 files / 5.1 MB.

## Test

No new test and no src change: the remaining map pack is 1.8 MB of fighter sheets the arena draws for whichever heroes are picked, so a per-scene skip would need a per-match hero list and a lazy load in CharacterView (risk, saving about 1.8 of 13 MB, inside run noise).

## Outcome

Not implemented, nothing left to skip safely. Boot after the earlier slices (3 boots, PC): arena views ready 1231-1534 ms (was 1761-1906 ms in S1), pack.img end 788-968 ms. Numbers in ideas/in-progress/e2e-30min-cheaper-boot-1221.md Progress. Test pinning the existing behaviour: src/game/assets/load-list-arena-packs.test.ts (arena list excludes the Large portraits, default list unchanged).
