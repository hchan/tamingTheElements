---
status: idea
class: qa
added: 2026-12-19
priority: high
---

# Sweep every hero for facing, both sides, with a contact sheet

Source: the owner (2026-12-19): "abyssor, umbrel are facing the wrong direction" ([hero-facing-abyssor-umbrel-1219](hero-facing-abyssor-umbrel-1219.md)). `src/game/assets/native-facing.ts` and its tests pin a table, but nothing compares the table with what the baked sheets and the real game show.

Add a headless tool (`tools/qa/facing-sweep.ts`, run on the PC through the e2e router, not the Mac) that, for each hero, loads `?hero=<slug>&foe=<other>` on the left and on the right side, takes a real-game screenshot and checks the head points at the foe (sheet-row based check first, pixel centroid of the head region as the fallback), then writes one contact sheet and a pass/fail table to `.scratch/`. A spec runs it for the roster and fails with the hero names. Add it to the nightly list.

acceptance: today's main fails for abyssor and umbrel; the table lists every hero with a verdict.
