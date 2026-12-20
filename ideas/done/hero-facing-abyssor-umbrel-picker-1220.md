---
status: done
class: bug
added: 2026-12-19
priority: high
sim: no
---

# Abyssor (and Umbrel) face the wrong way on non-arena screens (owner 2026-12-19)

## Findings

- The arena is right for both (NATIVE_FACING and baked sheets; earlier builder's shots in `.claude/worktrees/agent-ab1c18e493d31ed62/.scratch/shots/`).
- Convention (hero-facing-nykra-zephra-umbrel-1215): every picker/HUD strip and `<hero>Large.png` looks right (or head-on); nykraLarge and zephraLarge look right.
- Defect: `public/assets/img/map/abyssor.png` (picker, HUD, tour card strip) and `abyssorLarge.png` (menu showcase, tour select, KO collapse) both looked LEFT. `strip-facing.test.ts` only compared strip vs Large, so it passed.
- Umbrel: strip and Large agree (body, legs and claws right, tendrils trail left); the picker, tour card and menu showcase all show it facing right. No change, evidence below.
- Cut-in: `CUTIN_NATIVE_FACING` already 1 for abyssor and umbrel (set 2026-12-15); cut-in composites were not changed.

## Fix

- Mirrored `abyssor.png` (per 80 px frame) and `abyssorLarge.png` (whole image) with `tools/assets/mirror-map-strips.ts` (now also mirrors a whole `<hero>Large` painting).
- `showcase-data.ts`: abyssor facing `front` to `right` (it is no longer head-on-by-coin; inward flip rule now applies).
- `tests/repo/strip-facing.test.ts`: Abyssor and Umbrel Large and strip must match the right-facing fingerprints in `tests/fixtures/facing/right-facing-masks.json`; fails on the old abyssor art (abyssorLarge distance 131 vs 6), passes now.

## Outcome (real-game screenshots, headless Chromium via dev server, 1280x720; script `.scratch/screens.mjs`)

Paths (worktree `.claude/worktrees/agent-ae5e0708c95647748/.scratch/shots/`): `before-` and `after-` for `abyssor` and `umbrel` x `picker`, `hud`, `tour`, `cutin`, and `showcase-seed2` (abyssor) / `showcase-seed10` (umbrel).
- After: Abyssor's HUD portrait and picker icon look right, the arena fighter faces its foe on the right, the menu showcase shows it facing inward. Umbrel unchanged in all screens (right-facing).
- KO collapse not captured (needs a played-out match end); it uses the same Large file, covered by the mirrored asset and the test.
- Pins updated for the abyssor facing change: showcase-data(-more) tests (right-facing count 14, seeded picks, left/right slot counts) and the abyssorLarge sha256 in `tools/assets/roster24-art/install-large-provenance.json` (the mirrored file is now the shipped one).
- Pinned by `tests/repo/strip-facing.test.ts` (fails on the old abyssor art).
