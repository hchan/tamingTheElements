---
status: done
added: 2026-11-14
---

# QA r41: fight polish (desktop 1280x720)

Verified from r40: ghost trail shows on Sindarosa fading (2v2-hit.png, translucent red trail plus ring and FADE 2s chip); terrain chips (FIRE x2, WATER +HP, AIR x2) fade/read on all four stages (stage-*-hit.png). Tag swap shows TAG! banner, chevron ring and IN/BENCH state (tag-1.png).

New observations:
- super-b.png: the "FIGHT" round-intro word is still faintly visible behind a super's rings and burst (ghosted text under the effect). Fade it out faster or draw it below effects.
- tag-1.png: the First Blood hint is half-faded under the action bar while TAG plays; hide hints during a tag call so there is one focus.
- stage-water-hit.png / stage-air-hit.png: the player sprite is visibly pixelated/noisy next to the smooth foe sprite (Fiara fire texture); the SF/MvC bar is crisp characters, so upscale or clean Fiara's bake.
- Hit still frames show damage numbers and bursts, but attacker anticipation (lunge/recoil) still cannot be seen in stills; a hit-stop capture test would settle this.

## Status 2026-11-27 (qa-r41 agent)

FIGHT word under the super rings: does not reproduce on current main by code and test evidence (no new screenshot taken).
- Fixed in 610baa9df (qa-r43): `round-view.ts` sets `fightDropped = banner.from` while `cutUp(registry)`, and `fightYields` (`src/game/hud/banner-lanes.ts`) keeps that FIGHT! banner dropped for good, so it never redraws over a burst that outlives the cut-in. `bannerDraws` also hides any banner during the cut-in. Pinned by `banner-lanes.test.ts` ("FIGHT! yields to a super (qa-r43)").
- `FIGHT_BANNER_TICKS = 30` (qa-r49) shortens the word further. Verified clean in r44 (`ideas/done/qa-r42-findings.md`) and listed fixed in r49.
- The Fiara sprite noise bullet was also recorded clean by r49. Remaining open here: the tag-time First Blood hint (fixed by `TAG_CALL_EVENT` per r49) and a hit-stop capture test for anticipation.

## Closed 2026-11-27

The FIGHT-under-rings item is verified fixed in code (610baa9df, qa-r43) and now pinned by a frame-sequence test in `src/game/hud/banner-lanes.test.ts` ("FIGHT! never redraws over a super burst (qa-r41)"). Moved to done; the hit-stop capture bullet stays unscheduled and is not a defect.
