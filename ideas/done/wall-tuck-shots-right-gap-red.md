# wall-tuck-shots right gap red

status: done
added: 2026-12-12
priority: high

Red: full PC run of main 23b4d5455, wall-tuck-shots.spec.ts:9 right gap 52.3 (> 8).
Not timing (the gap is still there when measured before the 11 s screenshot) and not the hero (the default has been Sindarosa since 2026-11-10).
Cause: Sindarosa idle/E#0 (flipX) has 24 px of transparent padding on the wall side; wallTuck pins the frame box to the wall and clampToWorld only moved a sprite inward, so the opaque span stopped short of the wall (boxR 1896 of 1920).
Fix: wallSettleX (hero-scale.ts) also pulls the span out to the wall, fading with the sim box distance; character-view clampToWorld uses it. The spec now also reads the row before the screenshot and prints it in the message.
