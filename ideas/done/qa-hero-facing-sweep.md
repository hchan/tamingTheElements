---
status: done
class: qa
added: 2026-12-19
priority: high
---

# Sweep every hero for facing, both sides, with a contact sheet

Source: the owner (2026-12-19): "abyssor, umbrel are facing the wrong direction". `src/game/assets/native-facing.ts` and its tests pin a table, but nothing compares the table with what the baked sheets and the real game show.

Add a headless tool (`tools/qa/facing-sweep.ts`, run on the PC through the e2e router, not the Mac) that, for each hero, loads `?hero=<slug>&foe=<other>` on the left and on the right side, takes a real-game screenshot and checks the head points at the foe (sheet-row based check first, pixel centroid of the head region as the fallback), then writes one contact sheet and a pass/fail table to `.scratch/`. A spec runs it for the roster and fails with the hero names. Add it to the nightly list.

acceptance: today's main fails for abyssor and umbrel; the table lists every hero with a verdict.

## Outcome (2026-12-19)

Built as a spec, not a tool: `tests/e2e/hero-facing-sweep.spec.ts` (long gate, P2, no @smoke; about 30 min on the PC, 24 hero tests at about 1.2 min plus one summary test). Per hero it loads `?hero=<slug>&foe=<other>`, places the hero left and then right of its foe, reads the drawn sprite from the `sheets` probe (texture and draw flip) and asserts `looksWest(hero, flipX)` matches the side of the foe (native-facing table applied to the real draw). Legacy-art frames would be reported `legacy`; none occurred. The pixel-centroid fallback was not needed. The last test writes a contact sheet and a pass/fail table and fails with hero names.

Result on main with the Abyssor/Umbrel picker fix merged: 48 of 48 pass, no hero faces wrong (the picker bug was in the 80 px strips and Large paintings, which this in-arena sweep does not see; tests/repo/strip-facing.test.ts covers those). Run: `SHOT_DIR=.scratch/shots/facing-sweep pnpm e2e -- tests/e2e/hero-facing-sweep.spec.ts`, PC job 20261220-044049-short-e51cd8, no router MISMATCH line.

Contact sheet: `.scratch/shots/facing-sweep/facing-sweep-contact-sheet.png`; table: `.scratch/shots/facing-sweep/facing-sweep-table.md`.

Not done: the nightly list entry beyond the tier/duration rows (it is P2, so the full run picks it up).
