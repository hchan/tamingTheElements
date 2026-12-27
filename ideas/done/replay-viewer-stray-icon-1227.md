---
status: done
added: 2026-12-27
priority: medium
class: bug
---

# Replay viewer: a small icon overlaps the "OK" line under each fighter's name

A small green icon has been seen over the "OK" health word under each fighter's name in the replay viewer.
Reproduce with a real-game picture, find what draws it, and keep the two apart. Also check the viewer at
1v1 and 2v2, default and largest size, for other clear overlaps, clipped text or wrong words.

## Outcome

Done 2026-12-27. Cause: the buff square of the health-words HUD sat at a fixed y in the same column as the words,
which wrap to "HP 100%" / "OK"; a green square showed through the "O" and read as a green "0". The square carries
information (an active buff and its time left), so the row now sits under the measured words.
Test: `src/game/hud/hud-status-chips.test.ts` (fails on the old code).
Real-game pictures at tick 100, 1v1 and 2v2, before and after. No other clear fault was found in the viewer.
