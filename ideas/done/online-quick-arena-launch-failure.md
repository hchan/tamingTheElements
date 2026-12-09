---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Online quick: arena launch failure leaves the screen stuck on playing

## Problem

`startQuickArena` (src/game/app/online-quick-flow.ts) sets state `playing` then awaits `launchOnlineArena`, which dynamically imports the Phaser chunk. If the import rejects, the rejection is unhandled and the screen stays on `playing` with no message.

## Fix

Catch the rejection; when the screen generation is still current, drop the match and show a "could not start the match" failure.
