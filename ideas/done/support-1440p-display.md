---
status: done
added: 2026-12-01
---
# Support displays up to 1440p (2560x1440)

Owner request 2026-12-01: make sure the game supports resolution up to 1440p. Size S/M, sim no.
Audit the Phaser scale config, canvas CSS caps, DOM menus/HUD scaling and Display Size at 2560x1440
(sanity: 1920x1080, 2560x1080), fix any cap, add unit tests and a long-gate headless e2e at 2560x1440
(lowest and highest Display Size, plus 1920x1080).

## Findings

- Only cap found: pickResolution used the device pixel ratio alone, so a 1x 2560x1440 window got a 1920x1080 backing store upscaled 1.33x. Fixed: the window size counts too (cap stays 2 = 2560x1440).
- No other 1280/720 caps: FIT scaling, #game sizes in vw/vh, wide view capped by the world (2560x1080 -> 1706 logical), Display Size is a CSS fraction.
