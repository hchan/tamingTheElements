---
status: idea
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
