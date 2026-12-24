---
status: idea
added: 2026-12-24
priority: medium
---

# Show and sound the 30-tick Super hold

## Problem
From reading src/game, nothing is drawn or played while Super is held for the late hit; the cue, shake and wash start only at the cast (event 88). The player and the foe cannot see the hold building for its 0.6 s.

## Proposed fix
A fill on the Super box and a rising sound while the hold runs, read from the command and the meter in the view (no sim change). Stop both on release.

## Test
A unit test of the fill value at 0, 15 and 30 ticks, and a real-game screenshot mid-hold.
