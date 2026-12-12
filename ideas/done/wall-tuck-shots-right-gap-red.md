# wall-tuck-shots right gap red

status: done
priority: high

Red: full PC run of main 23b4d5455, wall-tuck-shots.spec.ts:9 right gap 52.3 (> 8).
Cause (likely, from the ghost-bar fixer's clue): the spec took page.screenshot (about 11 s on the PC) before reading arena.sheets(), so the live sim moved the hero off the wall before the gap was measured.
Fix: read the sheet row first, then take the screenshot.
