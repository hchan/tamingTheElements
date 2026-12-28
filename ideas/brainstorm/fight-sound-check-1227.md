---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---

# Check in a real browser what a player hears

## Goal

Measure the audio output in headless Chromium through menu, fight, results, rematch and back. Check that music starts and stops cleanly, that each moment sounds once, that the mix does not clip and that mute and volume act at once and persist. Fix faults a player would notice, each with a failing test.

## Files

- `tests/e2e/zz-sound-probe.spec.ts`
