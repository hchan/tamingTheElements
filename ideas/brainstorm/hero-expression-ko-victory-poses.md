---
status: idea
added: 2026-11-16
---

# Hero expression, KO and victory pose art

Goal: per-hero hurt, angry and smug expression variants for portraits, plus a KO pose and a victory pose for all 24 heroes, usable in the HUD, round-end card and win splash.

Why: heroes currently only show a neutral portrait; KO and win moments lack character (see [sf-win-quotes](../in-progress/sf-win-quotes.md), [round-result-banner](../done/round-result-banner.md)).

- Size: L (24 heroes, 2-3 images each).
- Dependencies: final portraits and rigs ([hero-rigs](../brainstorm/hero-rigs.md), [roster24-art-redo](../brainstorm/roster24-art-redo.md)); feeds [splash-and-montage-art](splash-and-montage-art.md).
- GPU-suitable: yes (image generation plus cleanup), consistency checked against the originals.
- Owner-gated: yes (art look; show a sheet first).

## Progress note 2026-11-19 (gpu-job-server)
KO rounds 3 and 4 (jobs c53f, 10ca) failed for fiara_ko and glimmaw_ko: r3 art-director REVISE (knot, upright fish); r4 contact sheets (`.scratch/ko-victory/sheets-r4/`) show fiara tiny and scribbled, glimmaw still upright and roaring. Rule 13 applies (two failed rounds): change method. Next: rig-only KO frames (rotate/squash/tint of the baked sprite, as the plan's fallback for released heroes) instead of i2i repaints. Approved victory stills (fiara 46311_d0.5, glimmaw 46353_d0.55) stay held in `.scratch/ko-victory/`. Cyclonius still needs its own method.

## Progress note 2026-11-19 (cut-in backdrops)
Art-director approved 10/12 cut-in backdrops (.scratch/cutin-backdrops-out/approval.json). echo and wispera REVISE: queued 9cac (my variant) and the director's exact prompts (seeds 49054-57, 49044-47), fallback hue-regrade of 49052/49040.

## Progress note 2026-11-19 (cut-in r4)
Art-director approved echo 49060 and wispera 49073 (my variants; its own prompts rejected: focal point mid-frame). All 12 cut-ins approved (`.scratch/regen-r4-approval.json`, sheet `.scratch/cutin-final-sheet.png`). Earth plate r4 failed again (riveted metal): r5 queued as g-20261119130251-fa2f (basalt prompt, neg rivets/metal, seeds 45200-03); rule 13 fallback is a CC0 basalt texture.

## Progress note 2026-11-26 (procedural KO collapse)
Rig-only stills failed the art-director (Fiara REVISE, Cyclonius REJECT), so Fiara and Cyclonius lose via a procedural DOM collapse of their Large portrait on the Versus result screen: `src/game/fx/ko-collapse.ts` (parameter table `KO_COLLAPSE`, `ko-collapse.test.ts`, e2e in `tests/e2e/victory-still.spec.ts`, shots in `.scratch/ko-collapse/`). Render only, no SIM_VERSION bump. Fiara: scaleY 0.5, ember tint, rising embers. Cyclonius: scaleX 1.25, scaleY 0.55, alpha 0.6, grey-blue, base dust. Other heroes without KO art are unchanged.

## Slot #9 result (art session, 2026-11-26): whole-sprite i2i not viable; parked by coordinator

Method probe on Kindrel and Nykra (hurt/angry/smug expressions), whole-sprite i2i at denoise 0.35-0.45: art-director REVISE 2 on both (verdict `.claude/worktrees/gpu-job-server/.scratch/expr-probe/approval.json`): the expression does not appear at a denoise that keeps the design, because the face is about 5% of the sprite. Not viable for a bulk run (rule 13, rule 14).
Remaining routes (neither needed for playability): (a) head-only inpaint at 2x crop or canny ControlNet with a free head region, which needs a tool the GPU queue does not have (a `tools/gpu-queue` change); (b) procedural rig edits on our side (head swap frame, squint overlay, ear rotation) driven by the hurt/KO/victory states. Coordinator decision (owner delegated game decisions): PARKED, no GPU slot; revisit only after the 24 heroes' ability/KO/victory presentation is finished. If revisited, start with (b) on one hero (Kindrel) as a Phaser/CSS overlay with a real-game screenshot to the art-director.

Status: partly built: pilot pose contact sheet (e0cbd40f3), KO and victory stills for several heroes in public/assets/img/ko and victory; expression variants parked (43ac44558); remaining heroes outstanding.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27
Why: heroes currently only show a neutral portrait; KO and win moments lack character (see [sf-win-quotes](../done/sf-win-quotes.md), [round-result-banner](../done/round-result-banner.md)).
