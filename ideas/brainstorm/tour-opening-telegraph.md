---
status: idea
added: 2026-11-27
---

# Tour stage 1: telegraph the first rush

From qa-r123 #7 (still open per the qa-r124 triage). In Tour stage 1 the foe holds at about 232 px and then rushes once "Fight!" is on screen. The pacing is good, but nothing warns the player first, so the opening reads as a walk rather than the start of a fight.

Idea: a short wind-up cue (about 0.3 s flash, growl or stance change on the foe) before the `openingRush` (`src/game/app/tour-match.ts`) starts. Presentation only; no sim change. Needs a real-game screenshot or clip before it is called done.
