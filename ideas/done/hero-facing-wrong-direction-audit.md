---
status: done
priority: low
added: 2026-12-08
---

# Hero facing wrong direction audit (owner report 2026-12-09)

Owner: "some of our heroes are still facing the wrong direction"; named nykra, umbrel, zephra (and "the goat", which is zephra: the antlered winged goat).

## Finding

The in-game sheet path is correct. Judged from the baked idle/E frame (and idle/SE/NE/S/N, walk, cast, hurt, guard, dash, ko, victory, tagIn rows of nykra, umbrel, zephra, all painted the same way per hero) against `NATIVE_FACING`: all 24 entries are right (nykra and zephra paint west and are declared west; umbrel paints east, `front` means no inversion). The flip path (`sheet-frames.ts` resolver, `pose-frames.ts` vertical rows, HUD portraits from the legacy east-facing map sprites) was traced and is consistent; `native-facing.test.ts` already pins the per-hero values.

The two places that were wrong are the non-sheet pictures:

1. **Victory stills** (Versus result screen, winner card on the left beside the loser): brazgor, zephra, nykra and umbrel are painted looking LEFT (approval.json `facing: left`), so the winner looked away from the foe. Now mirrored (`VICTORY_LOOKS_LEFT`, `src/game/fx/victory-facing.ts`), pinned against approval.json by `tests/repo/victory-still-facing.test.ts`.
2. **Main-menu showcase** (`showcase-data.ts`): the cut-outs (map/<hero>Large.png) of kindrel, brazgor, ouroth, nykra, glimmaw, quarrak, durrok, umbrel, hyalia, zephra, vortigal all look right but were marked `front`, so a coin flip made about half of them face away from the buttons. Now `right` (existing rule: left slot unflipped, right slot flipped).

| hero | sheet E row looks | NATIVE_FACING old/new | victory still | menu cut-out | change |
| --- | --- | --- | --- | --- | --- |
| abyssor | west-ish/front | west / west | front | front | none |
| brazgor | east | east / east | left -> mirrored | right (was front) | victory, menu |
| curomo | east | east / east | right | right | none |
| cyclonius | east | east / east | n/a | front | none |
| durrok | east | east / east | right | right (was front) | menu |
| echo | front | front / front | n/a | front | none |
| fiara | east | east / east | n/a | front | none |
| glimmaw | east | east / east | right | right (was front) | menu |
| hyalia | east | east / east | right | right (was front) | menu |
| ishimi | front | front / front | right | front | none |
| kindrel | east | east / east | right | right (was front) | menu |
| lavax | front | front / front | n/a | front | none |
| morblass | front | front / front | right | front | none |
| nykra | west | west / west | left -> mirrored | right (was front) | victory, menu |
| ouroth | east | east / east | right | right (was front) | menu |
| pax | east | east / east | n/a | front | none |
| quarrak | east | east / east | right | right (was front) | menu |
| rokcore | front | front / front | n/a | front | none |
| sindarosa | east | east / east | right | right | none |
| treenoc | front | front / front | n/a | front | none |
| umbrel | east (reads front-3/4) | front / front | left -> mirrored | right (was front) | victory, menu |
| vortigal | east | east / east | right | right (was front) | menu |
| wispera | front | front / front | right | front | none |
| zephra | west | west / west | left -> mirrored | right (was front) | victory, menu |

Not verified in a real-game screenshot (no browser run in this brief); judged from baked frames and the cut-out art.
