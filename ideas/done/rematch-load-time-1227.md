---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---

# A rematch shows the fight as fast as the first fight, and the long rematch waits came from software graphics

## Goal

A long-session measurement saw a rematch take 7-13 s to show the fight against about 5 s for the first one. Split the time
between pressing the button and the first playable frame into parts, and fix it if a player on a normal computer would
notice.

## Files

- `ideas/done/rematch-load-time-1227.md`

## Progress

- Read the fight start path: every fight makes a new Phaser game, so Preload asks for, decodes and uploads the art again
  (about 250 files, 48 MB from the browser cache). No deliberate wait holds the fight back: the VS card is decoration and
  is not awaited.
- Ran a temporary long-gate spec on the PC three times (production asset list with sounds, 1280x720), with marks for the
  new canvas, the arena scene, the views being ready, texture upload, shader and sound decode time. The spec was removed
  afterwards; the last version with it is commit 6c9b919.

## Outcome

No game code changed: the long rematch waits belong to the test machine's software graphics.

Measurements, ms from the click to the second frame after the views are ready. Both renderers run on the CPU.

| renderer (job) | first | rematch 1 | later rematch | rematch 1 after 8 s on results |
|---|---|---|---|---|
| SwiftShader (24241e) | 3906 | 8362 | 2129 (5th) | not run |
| SwiftShader (28bea0) | 5592, 3612 | 11883 | 3324 (3rd) | 4290 |
| llvmpipe (a3a466) | 3657, 2579 | 1829 | 1850 (3rd) | 2223 |

- The same spec with only the renderer changed: rematch 1 fell from 11.9 s to 1.8 s.
- The slow SwiftShader rematch 1 is nearly all GL time (texture upload 8.3 s of 11.9 s, against 0.6 s in llvmpipe) with no
  code files fetched. It was much shorter after 8 s on the results page.
- Parts of a llvmpipe rematch 1: click to new canvas 0.26 s, asset loading to the arena scene 1.36 s, lazy views 0.16 s.
  Sounds decode alongside the pictures and end earlier.

Not proven: no run used a hardware GPU (the PC browser has none and the Mac was not used), so "faster still on a normal
computer" is an expectation; what SwiftShader is still busy with after the first fight; a real HTTP cache over a network
(the test browser fetched three files in full again on each rematch).

Not done, as nobody needs it today: keeping one Phaser game across rematches would skip most of the 1.5-2 s, and is a
rework of the fight teardown.
