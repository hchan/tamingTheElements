---
status: in-progress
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
