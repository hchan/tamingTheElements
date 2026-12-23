---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Load only the stage's map tiles and skip results art in the arena (test builds)

Measured by e2e-arena-boot-cut-1223 (.scratch/boot-phases.md, PC): after click, the arena boot downloads img/map (50 files, 6.5 MB),
img/ (victory.png 2.4 MB, pria.png 1 MB, airCorner 0.9 MB) and img/fx (96 files), and Phaser `_processTexture` spends ~520 ms per boot
uploading them under SwiftShader. Estimate 0.3-0.6 s per test if only the chosen stage's tiles and the art the arena shows are loaded.
Touches src/game/assets/load-list.ts and Preload.ts, so it waits for the queued audio and Large-portrait branches to merge.
Also noted: the WebGL probe costs ~700 ms but only moves the first-GL-context cost to Phaser (skipping it gained nothing); the real lever
for that is hardware ANGLE (ideas/brainstorm/e2e-gpu-gl-ab-1222.md).

Acceptance: click-to-arena-ready median drops by 0.3 s or more (4-boot median, same spec as e2e-arena-boot-cut-1223).

## Outcome

Shipped (test builds only; production list unchanged, pinned by src/game/assets/load-list-arena-packs.test.ts). Finding: the click-to-arena path (menu
Practice) boots Preload with a URL that has no hero/foe/arenaDemo, so the earlier `arenaPacksOnly` trim never applied to it. New `deferUnusedArt`
(every test-build boot except `?ff=allpacks`) drops the `map:*Large` portraits (DOM screens fetch them by URL) and the unused `sprite:` victory, pria
and the four corner images; the Cinematic scene loads `pria` on demand (`preload`), results screens render their own art. The stage floor `bg:*` images
are small and still all loaded (not split by stage: the stage is not known at preload).
Click-to-arena-ready, 4 boots, PC short lane (method: .scratch/e2e-arena-map-pack-lazy-1223/arena-boot-phases.spec.ts.txt, not committed):
before [3749,2667,2811,3164] median 2988 ms (PC e2e 20261223-101132-short-ef6b2f); after [2461,1822,1588,1748] median 1785 ms
(PC e2e 20261223-102136-short-792606; a second job 20261223-102930-short-208ea7 printed identical numbers). Single runs on a busy PC: the drop (about
1.2 s) is larger than the earlier 2.0 s quiet-PC baseline noise, so treat it as at least the 0.3 s asked for.
Smoke: PC e2e 20261223-102956-short-8839b7, 12 passed. Results/cinematic specs (cinematic-teardown, round-result, victory-still,
tour-result-screens-fit-viewport): PC e2e 20261223-103621-short-f16872, 16 passed.
