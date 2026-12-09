---
status: idea
added: 2026-11-16
priority: medium
---

Status (2026-11-27 triage): partly built (splash S3 pickers backdrop merged); remaining: hero-select splash per hero, win/loss splashes, vs and end-of-match montages, Help header art.

# Splash and montage art (menu, title, Help, hero select, team select, vs, win/loss)

Status: S4 shipped (match-end win/lose backdrop, src/ui/styles/match-end-backdrop.css); S5 shipped (Help header rotating help backdrop, src/ui/screens/help-backdrop.ts; the Tour stage card already had elementBackdrop from S3); S6 remains.

Goal: a set of originals-style (Fiara/Treenoc look, not the scrapped grim redesigns) key-art stills and short montage sequences: title and menu backdrop, Help header art, hero-select splash per hero, win and loss splashes, and an SF/MvC-style team-select montage (team slots, hero reveal animation as each fighter is locked in, a vs/intro montage, and an end-of-match montage). Owner request 2026-11-16.

Why: the menu and select screens are the first thing players see and read bland (see [qa-menu-bland](../done/qa-menu-bland.md), [mvc-3v3-select-and-regen](mvc-3v3-select-and-regen.md), [tour-select-screen-redesign](../done/tour-select-screen-redesign.md)).

- Size: L (art M, screen logic and sequencing M).
- Dependencies: roster24 art decisions ([roster24-art-redo](../done/roster24-art-redo.md)) for the 12 new heroes; extends [menu-and-graphics-animation-everywhere](../done/menu-and-graphics-animation-everywhere.md) (stills and layered motion).
- GPU-suitable: yes for the art stills (see [remote-gpu-offload](../done/remote-gpu-offload.md)); the screen logic and montage timing are render-only (no sim change) and need no GPU.
- Owner-gated: yes for the art (show a contact sheet first, as with roster24); the layout and reveal logic are pre-approved.
- Player-facing text: Play, Versus, Online, Settings, Help only; never Classic, Arcade, ruleset or Capture (Snag).

## Progress note (2026-11-19)
Missing element variants (earth first) queued from .scratch/plans/splash-next-queue.json (11 prompts x 4 seeds, round 2 of 2).

## Status (2026-11-27)
In progress: splash-art helper (S1) merged; select-screen element backdrops (S3, branch wt-splash-s3) built; S4-S6 pending.

## Remaining (2026-11-27)
Goal: S6 (remaining step after S4, S5).
Next step: read the S6 brief in .scratch/plans/splash-next-queue.json and build it; verify with real-game screenshots.
Files: src/ui/screens, splash CSS, assets. Size M. Sim-blocked: no. Shared files: asset manifest.

## Integration 2026-11-27 (b27)
Integrated 13 art-director-approved backdrops (team fire/water/air, help fire/water, plate air/earth, win and lose fire/water/air) via tools/assets/splash-gen/integrate.ts (t2i names accepted; convert.py gained darken and heal options: plate air centre darkened 12%, speck healed at the bottom-right of lose air). Void and never integrated: team r1 45432/45436/45439, plate earth 45193. Help earth 45803 stays as shipped (no splash cell; falls back to arena art). Help header screenshot with fire art checked.
