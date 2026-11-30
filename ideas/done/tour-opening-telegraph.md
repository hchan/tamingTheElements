---
status: done
added: 2026-11-27
---

# Tour stage 1: telegraph the first rush

From qa-r123 #7 (still open per the qa-r124 triage). In Tour stage 1 the foe holds at about 232 px and then rushes once "Fight!" is on screen. The pacing is good, but nothing warns the player first, so the opening reads as a walk rather than the start of a fight.

Idea: a short wind-up cue (about 0.3 s flash, growl or stance change on the foe) before the `openingRush` (`src/game/app/tour-match.ts`) starts. Presentation only; no sim change. Needs a real-game screenshot or clip before it is called done.

## What shipped (2026-11-28)

The stage 1 foe now holds for WINDUP_TICKS (15, 0.3 s) at the start of each fight while an orange ring gathers on it, then the opening rush walks (src/game/app/tour-match.ts, tour-windup.ts, wired in tour.ts). App/view only, no sim change. Screenshot: .scratch/tour-opening-telegraph/cue.png in the builder worktree. Existing test margin "plain > rushed + 30" relaxed to +15 because the wind-up costs 15 ticks.
