---
status: done
added: 2026-11-29
---

# kindrel-cinder-spray-loop-integration

The art session approved a keyed Kindrel cinderSpray loop body (920x460 RGBA, 4/5 from the art-director). It beats the shipped `cinderSprayLoop.png`.

Work:
- Add a CPU flicker strip: per-frame jitter of the approved body, keeping the rightward direction (no GPU round needed).
- Integrate the strip in place of the shipped cinderSprayLoop asset (manifest entry, view wiring, real-game screenshot as proof).

Out of scope: Umbrel sporeBurst, Hyalia stingingFilament and boulderRoll stay procedural after two failed GPU rounds.

## Progress

- DONE slice: `tools/assets/loop-proc/cinder_r1012.py` keys the approved still (crop x40-500,y140-370, luminance key with gamma/gain boost, 1 px dilate/bloom, off-hue and cream specks tinted ember orange, 2x to a 920x460 body, forward = right) and writes an 8-frame CPU flicker strip (integer-LCG shift up to 6x4 px, scale pulse, per-ember brightness noise; frame 0 unjittered) to `public/assets/img/fx/loop/cinderSprayLoop.png` (1280x160). Source and approval live in `tools/assets/loop-proc/sources/`, pins in `tools/assets/loop-proc/cinder-r1012.json`, test `tests/repo/cinder-spray-loop.test.ts`.
- DONE slice: manifest row and `projectile-view.ts` unchanged (same url and 160 px frame, so no wiring change); `loop-proc/install.py` no longer installs cinderSpray (four strips left) and `real-loops.test.ts` treats it as superseded.
- Decision: the body is 2:1, so it is fitted by width into the square 160 px frame (about 80 px tall, centred).
