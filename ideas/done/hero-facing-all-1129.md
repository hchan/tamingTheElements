---
status: done
added: 2026-11-29
---

# Hero facing audit, all 24 heroes (2026-11-29)

Checked in the real game (dev server, headless Chromium, `?hero=<slug>&foe=fiara` and `?hero=fiara&foe=<slug>`; fiara vs brazgor for fiara and brazgor themselves), after 300 manual ticks (idle) and 10 live ticks holding Space (attack frame). P1 stands on the left and should look right; the foe stands on the right and should look left. Judged by eye on the screenshots below.

Shots (gitignored, in the builder worktree `.scratch/shots/`): `facing-<slug>-p1.png`, `facing-<slug>-foe.png` (attack frame), `facing-<slug>-p1-idle.png`, `facing-<slug>-foe-idle.png`; contact sheets `sheet-0..3.png` (attack crops) and `idle-glimmaw.png`, `idle-umbrel.png`.

Result: all 24 face their opponent on both sides; no new wrong hero, so no code change. The 24-hero automated check already exists from the 58d213fd4 fix: `src/game/assets/native-facing.test.ts` (declared native facing per sheet via `NATIVE_FACING`, asserts E draws facing right and W facing left for idle, walk and cast). It is a declared table judged by eye, not a pixel test. A real pixel check of side-looking art was not added: the head side of a baked painting cannot be decided by mass or centroid reliably (quadrupeds, tails, wings), so the table stays the source of truth and this audit confirms it against the live render.

| slug | art looks | P1 facing | foe facing | verdict |
| --- | --- | --- | --- | --- |
| abyssor | west (flipped) | right | left | ok |
| brazgor | east | right | left | ok |
| curomo | east | right | left | ok |
| cyclonius | front | front | front | ok (head-on) |
| durrok | east | right | left | ok |
| echo | front | front | front | ok (head-on) |
| fiara | east | right | left | ok (near symmetric) |
| glimmaw | east | right | left | ok |
| hyalia | east | right | left | ok |
| ishimi | front | front | front | ok (head-on) |
| kindrel | east | right | left | ok |
| lavax | front | front | front | ok (head-on) |
| morblass | front | front | front | ok (head-on) |
| nykra | west (flipped) | right | left | ok |
| ouroth | east | right | left | ok |
| pax | east | front-right | front-left | ok |
| quarrak | east | right | left | ok |
| rokcore | front | front | front | ok (head-on) |
| sindarosa | east | right | left | ok |
| treenoc | front | front | front | ok (head-on) |
| umbrel | front | front, glow right | front, glow right | ok (head-on; the glow orb stays on the right side in both, not a facing flip) |
| vortigal | east | right | left | ok |
| wispera | front | front | front | ok (head-on) |
| zephra | west (flipped) | right | left | ok |

## Ouroth (snake), what the real game shows

Slug is `ouroth`. In play it is a dark scaled serpent in an S curve with a glowing orange head and lava seams, head toward the foe on both sides (correct). Problems seen: the lower body reads as one thick flat ring that does not clearly join the S curve above it; the head is small and bright against a soft dark body; between idle and attack frames there is almost no body change (the head stays level, a COIL label and a small hit box appear but the body does not rear or lunge); at P1 the body spills past the left edge of the arena frame, and as the foe the red target ring is much wider than the body. Full list for the art session is in `ouroth-art-fix-for-art-server.md`. No art was edited.

Evidence 2026-11-29: audit found no wrong hero and no code change; `vitest run native-facing` passes 25/25 on main c6a87bb5b.

Evidence 2026-11-29: audit found no wrong hero and no code change; `vitest run native-facing` passes 25/25 on main c6a87bb5b.
