---
status: done
added: 2026-11-26
---

# Integrate approved victory and KO stills for original heroes (curomo, ishimi, sindarosa)

Art session (2026-11-26), art worktree `.claude/worktrees/gpu-job-server`, approvals `.scratch/vic-orig/approval.json` (victory) and `.scratch/ko-orig/approval.json`, `.scratch/ko-orig2/approval.json` (KO).

Victory stills, art-director APPROVE 4 each (i2i d0.4 from the hero's own baked sprite on flat grey, 1024x1024): need the usual `tools/assets/victory-gen/victory-key.py` matte and scale (see commit 57da7ba8 for the pattern: provenance copy + `provenance/approval.json` entry + sha pin in `tests/repo/victory-frames.test.ts` + `VICTORY_HEROES`):
- curomo `.scratch/vic-orig/out/out/v-curomo_61001_d0.4.png`
- ishimi `v-ishimi_61001_d0.4.png` (static pose accepted, no limbs)
- sindarosa `v-sindarosa_61001_d0.4.png`
Not approved: rokcore (REVISE 3, idle stance), echo/lavax/morblass (REVISE 3), wispera (REVISE 2); round-2 i2i d0.5-0.6 queued (art session, rule 13).

KO stills (from the earlier verdicts): sindarosa `.scratch/ko-orig/sindarosa_ko.png` APPROVE 4; curomo `.scratch/ko-orig2/curomo_ko.png` APPROVE 4 (nudge a few px down onto the shadow). Integrate with an in-repo script into `public/assets/img/ko/`, CREDITS.txt, `tests/repo/ko-frames.test.ts` sha pin, add both to `KO_STILL_HEROES` and the `ko-still.test.ts` list. Originals are released heroes, so no flag gate. Remove curomo/sindarosa from any procedural-collapse list (see ../done/ko-procedural-wispera-lavax-morblass-echo.md: those six stay procedural: wispera, lavax, morblass, echo, rokcore, ishimi; ishimi KO is procedural but its victory still is approved).

Cast fx news (art session): Brazgor forgeGore/moltenHide REVISE (best seeds 111004 and 111012, round 2 queued); Ouroth scorchBreath failed twice, switching to a procedural cone (rule 13); Hyalia filament/bell REVISE (flat vector), reworking; procedural batch (talonRake, sporeBurst, hurlRock, boulderRoll, tentacleLash, abyssalPull, stoop, lureOrb) is with the director.

## Update (art-director, 2026-11-26): morblass victory approved, four victories now

Morblass victory still APPROVE 4 (beats shipped): `.claude/worktrees/gpu-job-server/.scratch/vic-orig3/out/out/v3-morblass_63031_d0.5.png` (1024x1024 on flat grey, needs the victory-key matte and scale), approval `.scratch/vic-orig3/approval.json`. So the victory batch is curomo, ishimi, sindarosa, morblass (one builder, four heroes, pattern of commit 57da7ba8). Echo, lavax, rokcore failed round 2 (REVISE 2-3): the art session switches to CPU warps from the baked sprite (arms/fists raised, vortex widened), wispera too (rule 13). Brazgor forgeGore failed round 2: moves to i2i from a procedural crescent init; moltenHide to i2i from seed 111016 (both queued).

## Update 2 (art-director, 2026-11-26): wispera victory approved, five victories; echo/lavax/rokcore parked

Wispera victory still APPROVE 4 (CPU warp v2): `.claude/worktrees/gpu-job-server/.scratch/vic-warp2/wispera_a.png` (1024x1024 RGB on flat grey, needs the victory-key matte and scale), approval `.scratch/vic-warp2/approval.json`, generator `.scratch/vic-warp2/w2.py` (untracked; copy to tools/assets/victory-gen/ for provenance). Director note: core slightly blown out, do NOT brighten.
Victory batch = curomo, ishimi, sindarosa, morblass, wispera (five). Echo, lavax, rokcore parked under rule 13 after three failed rounds (warps look cut/sliced): they keep the shipped victory presentation until a new method exists (rule 14 question with the owner still open).

## Progress (2026-11-26, builder)

Built on branch worktree-agent-a0b0eb181e6d7a028 (local commit, not pushed): victory stills for curomo, ishimi, sindarosa, morblass, wispera (victory-key.py HEROES, provenance copies, approval.json entries, sha pins, VICTORY_HEROES, w2.py kept as the wispera record, core not brightened) and KO stills for sindarosa and curomo (tools/assets/ko-gen/install-original-ko.py, approved/originals/, sha pins in ko-gen/approval.json and tests/repo/ko-frames.test.ts, KO_STILL_HEROES). Curomo KO nudged 6 px down. Parked: echo, lavax, rokcore (no approved victory; rule 13/14), more heroes later. Status stays idea until the owner/coordinator moves it.


## What shipped (2026-11-28)

Merged to main as d32c3b7ac: victory stills for curomo, ishimi, sindarosa, morblass, wispera (in `VICTORY_HEROES`, `public/assets/img/victory/`, sha pins) and KO stills for curomo and sindarosa (`KO_STILL_HEROES`, `public/assets/img/ko/`, `tools/assets/ko-gen/install-original-ko.py`). Verified on main 2026-11-28: all files present, lists and tests match. Ishimi KO stays procedural by design (see ../done/ko-procedural-wispera-lavax-morblass-echo.md). Echo, lavax, rokcore victory stills stay parked under art rules 13/14 (art session). No code change needed.
