---
status: done
added: 2026-11-27
priority: medium
---

# Stun: a visible mash-out (from QA r109 #2)

Source: `ideas/done/qa-r109-findings.md` item 2. Shorter stuns already shipped (Arcade `JUGGLE_STUN_STEP` 4, `COMBO_STUN_CAP_TICKS` 72 in `src/core/data/arcade.ts`) and the stun chip shows its timer (`src/game/hud/stun-secs.ts`). Still open: a stunned fighter cannot struggle out, so a Tag is refused ("Can't swap: stunned") and a 3-pip Super cannot fire until the stun runs out.

Idea: a mash-out struggle that shortens the stun (SF-style), shown on the chip. This is a sim design change in `src/core` (stun, input slot, golden replays), so it needs an Opus plan first with balance and golden impact (`gameplay-balance-analyst`), then a Sonnet build.

Closed 2026-12-10: parked for the release cut (post-release), plan attached.

## Plan summary (Opus planner, 2026-12-09)

VERDICT PARK (release cut). Stun is already nerfed 3x (v104, v117, v124); estimated saving is about 7 ticks on a 45-tick guard break; all 13 Arcade goldens and 3 baselines would change; the sibling idea sf-stun-dizzy-bar was dropped on 2026-12-09.

Design if reopened after Dec 31: reuse press edges (no new Command bit), STUN_MASH_TICKS 2 per unit, floor 12 ticks, at most 1/3 of comboStunTotal per combo, ArcadeE.stunMashed (27 to 28), AI cadence Easy none / Normal 4 / Hard 3. Tasks: T1 sim (Opus), T2 AI, T3 HUD, T4 measure, T5 refit.
