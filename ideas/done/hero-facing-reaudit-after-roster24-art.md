---
status: done
added: 2026-11-30
---

# Hero facing re-audit when redone roster24 sheets land

The 2026-11-29 audit (hero-facing-all-1129) found all 24 correct, but it judged the art by eye and `src/game/assets/native-facing.test.ts` only checks a declared table. The newest 12 heroes' art was scrapped and is being redone; each new baked sheet can face the other way. When a redone sheet lands: re-check it in the real game (`?hero=<slug>&foe=fiara` and the reverse, idle and attack frame, headless), update `NATIVE_FACING` if needed, and attach the screenshots. Optional: a pixel check for side-looking art if a reliable head-side signal is found. Sim: no.

## Re-audit result (2026-11-30)

Real game, headless Chromium on the PC via the e2e router (`tests/e2e/hero-facing-shots.spec.ts`, 48 tests passed; `e2e ran on: PC (job 20261130-040412-short-ae9ab6, short lane) -> exit 0`). Each hero as P1 (left, vs fiara; fiara vs brazgor) and as the foe (right), idle frame after 260 ticks and an attack frame (P1 holds the attack bit for 6 ticks; the foe side shows its reaction frame, it does not swing). Contact sheets (gitignored): `.scratch/shots/sheet-0..3.png`, single shots `.scratch/shots/facing-<slug>-<p1|foe>-<idle|attack>.png`. Judged by eye against `NATIVE_FACING`; no table change needed.

| hero | declared | P1 looks | foe looks | verdict |
| --- | --- | --- | --- | --- |
| abyssor | west | right | left | ok |
| brazgor | east | right | left | ok |
| curomo | east | right | left | ok |
| cyclonius | east | right (arm/head right) | left | ok |
| durrok | east | right | left | ok |
| echo | front | front | front | ok |
| fiara | east | right | left | ok |
| glimmaw | east | right | left | ok |
| hyalia | east | right | left | ok |
| ishimi | front | front | front | ok |
| kindrel | east | right | left | ok |
| lavax | front | front | front | ok |
| morblass | front | front | front | ok |
| nykra | west | right | left | ok |
| ouroth | east | right | left | ok (E row looks east; head toward foe on both sides) |
| pax | east | right-front | left-front | ok |
| quarrak | east | right | left | ok |
| rokcore | front | front | front | ok |
| sindarosa | east | right | left | ok |
| treenoc | front | front | front | ok |
| umbrel | front | front | front | ok |
| vortigal | east | right | left | ok |
| wispera | front | front | front | ok |
| zephra | west | right | left | ok |

Not done (optional, still open): a pixel-based head-side check; the spec's foe "attack" frame is a reaction frame, not a foe swing.
