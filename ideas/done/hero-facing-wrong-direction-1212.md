---
status: done
priority: high
sim: no
added: 2026-12-12
---

# Heroes still face the wrong direction (owner report 2026-12-12)

Owner: "some of the heroes are still facing the wrong direction". Art changed since the 2026-11-30 audit (ideas/done/hero-facing-reaudit-after-roster24-art.md). Re-judge all 24 in the real game with tests/e2e/hero-facing-shots.spec.ts (idle, attack, walk), fix `NATIVE_FACING` in src/game/assets/native-facing.ts or the resolver, attach before/after shots. Sim: no.

## Findings (2026-12-12, builder re-audit, no table change)

Real game, headless Chromium on the PC via the e2e router. Judged by eye from cropped contact sheets (scratch, gitignored: `.scratch/shots-before/sheet-0..3.png`, `.scratch/shots-move/msheet*.png`).

- `tests/e2e/hero-facing-shots.spec.ts`: 48 passed (idle and attack frame, each hero as P1 on the left and as foe on the right). `e2e ran on: PC (queue job raw-20261212-163052-short-59a71d, short lane, 48 passed, 30m40s)`. All 24 look toward the foe (front-declared heroes are head-on).
- New `tests/e2e/hero-facing-move-shots.spec.ts` (long gate: visual, about 2.5 min per hero): per hero, idle, walk toward, walk away, up, down, on the left and on the right of the foe. First 16 heroes (abyssor to pax): job raw-20261212-183640-short-c4a83f (router timeout 124 after 16 passed, all 16 judged). Last 8 (quarrak to zephra): job raw-20261212-200423-short-9f7b33, 8 passed. Every hero faces its foe or its direction of travel; walking away still shows the forward-facing side; N/S moves keep the last horizontal side. Nykra and zephra (declared west) zoomed: correct in every state.
- Baked atlas E rows re-read from `public/assets/img/sheets`: they match `NATIVE_FACING` (west: abyssor, nykra, zephra; the rest east or front).
- Result: no wrong-facing hero reproduced in the shots, so `NATIVE_FACING` and the resolver are unchanged. If the owner still sees one, the hero name and situation (which side, which action, which weather or terrain) are needed. Not covered: Super, cast, hurt, KO, victory and tag-in rows, dash and run-away frames.

## Findings, uncovered states (2026-12-12, slice hero-facing-uncovered-states-1212, no table change)

New specs (long gate, visual, P2 tier): `tests/e2e/hero-facing-action-shots.spec.ts` (per hero, on both sides of the foe: super before and after the cut-in, cast, dash toward, dash away, run away, hurt twice), `tests/e2e/hero-facing-end-shots.spec.ts` (victory and KO field frames in a best-of-3 round, plus the match-end card; and 2v2 tag-in via the picker), helper `tests/e2e/support/facing-shots.ts`. All 24 heroes shot and judged by eye from contact sheets (scratch, gitignored: `.scratch/sheets/act-*.png`, `end-*.png`, `tag-*.png`).

Per state, all 24 heroes, left and right of the foe:
- Super: field sprite faces the foe; the cut-in is a side-agnostic full-screen composite (same image left and right), so it cannot show a "wrong side" relative to the field.
- Cast, dash toward, dash away, run away: face the foe or travel direction. West-declared nykra, abyssor and zephra are correct; front-declared heroes are head-on.
- Hurt: sprite keeps its facing toward the attacker.
- Victory and KO (field frames): face the foe. The match-end card stills agree with `VICTORY_LOOKS_LEFT` (brazgor, zephra, nykra, umbrel mirrored; native facings of the rest match); no mismatch found.
- Tag-in: the incoming partner faces the foe on both sides.
- Result: no wrong-facing hero found in any of these states; `NATIVE_FACING`, the resolver and `VICTORY_LOOKS_LEFT` are unchanged. Still needed from the owner: hero name and situation.

Limits: KO frames and right-side shots are partly hidden by the "K.O." banner and the fiara foe's lingering fx; some left-side crops clip the hero at the screen edge; the abyssor (front-declared) victory card showed no still in the shot. Observations only, filed as follow-ups.

e2e lines (all short lane, PC, passed): raw-20261212-233124-short-62c34d (action, exit 0), raw-20261213-003732-short-f7620f (action, exit 0), raw-20261213-011021-short-503c25 (end, exit 0), raw-20261213-013739-short-abc340 (end, exit 0), raw-20261213-015810-short-2ab789 (end, 16 passed, exit 0). raw-20261212-225928-short-103974 returned exit 99 (tested c2744d6, HEAD moved during the run; the tests passed, but it is not proof for HEAD); its heroes' shots were used only after the later chunks confirmed the same spec.

## Findings (2026-12-14, owner named the hero: "nylak", read as nykra; pixel audit, no table change)

Method: cropped the baked atlas rows (`public/assets/img/sheets/*.png`, 240 px frames, rects from `sheets.generated.json`) at 120-240 px per frame, all baked E rows (idle, walk, cast, hurt, dash, ko, victory, tagIn, 4 frames) and, for nykra, also the SE, NE, S and N rows (2 frames each). Scratch only (`.scratch/hero-facing-wrong-direction-1212/`, gitignored).

- nykra: in every state and every baked direction (E, SE, NE, S, N) the head is on the left, tail and mane on the right: the art looks WEST. `NATIVE_FACING.nykra = 'west'` is right, and no row set (attack/cast/hurt/ko/victory/tagIn) is painted the other way from idle. The resolver draws east-side rows mirrored for west art (`flipX = r.flipX !== isNativeWest`), so it faces its foe on both sides; `native-facing.test.ts` pins E and W for idle, walk and cast.
- Victory still `public/assets/img/victory/nykra_victory.png`: head on the left, so `VICTORY_LOOKS_LEFT` (mirror on the left-hand winner card) is right. zephra_victory.png likewise looks left: correct.
- zephra: E rows head and antlers left, west: correct. brazgor: boar snout right, east: correct. abyssor: eye glow and head mass left, tentacles right, west: consistent. umbrel: curled tail left, legs and cap lean right, a 3/4 view; `front` shows no visible error (its victory still is left-looking, which is the separate `VICTORY_LOOKS_LEFT` entry).
- No mismatch found, so `NATIVE_FACING`, the resolver and `VICTORY_LOOKS_LEFT` are unchanged and no e2e run was made (no source change; the earlier real-game shots above cover nykra on both sides in every state). If the owner still sees nykra wrong, the likely cause is something outside this table (the shot, a specific stage or tag/weather overlay); the situation is still needed.

## 2026-12-14 follow-up: audit gaps re-checked (facing-audit-gaps)

- Re-cropped umbrel, vortigal and wispera with a pngjs montage (all rows, up to 6 frames each, E direction): umbrel tail left, legs and cap lean right, no row flips (declared front, ambiguous 3/4); vortigal beak right in every row and frame (east correct); wispera radially symmetric (front correct).
- Later frames (last frame of every row, plus all frames of fiara and treenoc idle/walk/cast) for every east or west hero: no row flips relative to idle. No mismatch found.
- Cut-in images exist for 21 of 24 heroes; cyclonius, echo and fiara have none. Pinned by `tests/repo/native-facing-files.test.ts`.

## Progress 2026-12-16

Shipped: full re-audit of all 24 heroes in every state (idle, attack, walk, super, cast, dash, hurt, KO, victory, tag-in), the nykra pixel audit and the gap re-check; no table change was needed. Merges carrying the slug are audit and spec records, not a fix.
Open: no wrong-facing hero reproduces; the owner has not confirmed what they still see (hero, side, action, stage or weather). Stays in brainstorm until the owner answers; then fix `NATIVE_FACING`/resolver or close as not reproducible.
