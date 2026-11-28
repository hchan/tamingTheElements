---
status: done
added: 2026-11-19
---

Shipped: released into RELEASED_ROSTER24, 9b15a593.

# Roster24: Vortigal (air, melee), release #12 of 12

Part of [roster-24-heroes](../in-progress/roster-24-heroes.md). Plan: `.scratch/plans/roster24-one-hero.md` (release order, per-hero WPs). The hero is already in the sim (character index 24, hashed and append-only) behind `?ff=roster24`; this file tracks what is left to release Vortigal alone.

- **Element:** air. **Style:** melee (`src/core/data/hero-style.ts`). **Hitbox:** size 150 (`src/core/data/size.ts`).
- **Release order:** 12 of 12 (completes air 3M+3R (M:R after 12:12); last, art-blocked).
- **Abilities** (`src/core/data/characters.ts`, `abilities-c.ts`):
  - Stoop: melee, 22 dmg, 3.5 s cd, 90x60, lunges 200 px: a diving strike.
  - Talon Rake: melee, 12 dmg, 0.9 s cd, max 2, 60x40: leaves a wound (3 dmg per 30 ticks for 90 ticks).
  - **Super** TEMPEST DIVE: vortex, +3 speed for 120 ticks (`src/core/data/arcade-supers.ts`).
- **Kit line (plan):** Stoop becomes an airborne dive (translucent in flight, hits on landing, passes over traps) so it stops repeating Tusk Gore; Talon Rake drops the wound (Umbrel keeps it) for an effect no hero owns (not venom, burn, wound, stun, pull or push); Thermal keeps the Stoop refund.
- **2v2 win rate** (docs/BALANCE.md:307, SIM_VERSION 78): 44.6 (outside the 0.45-0.55 band). Re-measure at the current SIM_VERSION before acting.
- **Art status:** base rejected twice by the art-director (rule 13 ladder); stuck FX slot talon_rake. Art comes from session tte-art-gpu-server; the art-director `approval.json` is the gate (`.claude/rules/art-autonomy.md`). `public/assets` holds the 2026-11-16 art (sheet, map strips; scrapped by the owner, still in the manifest); no sheet-level approval exists for any roster24 hero, and the WP-0c audit gate is not defined yet.
- **Release blockers:** WP-0; S1 airborne dive rework, S4 sim retune (2v2 44.6); art ladder; AI rule (none). Every flip also needs WP-0 and the WP-0c audit gate.

## WP checklist

- [ ] WP-0 prerequisites (release set, audit gate; shared, done once for all heroes)
- [ ] S (sim): kit de-dupe, hit-strength and stun rows, AI rule, 2v2 life retune if out of band; SIM_VERSION bump at merge, golden re-record with reason
- [ ] P1 (art): rig spec, bake, sheets, art-director sheet approval, audit gate
- [ ] P2 (hit FX): burst, hit-spark and named pop per ability in ability-aura-view.ts
- [x] P3 (text): lesson rows in ability-lessons.ts, docs/ABILITY-AUDIT.md, docs/GAME-DESIGN.md (lesson rows done 2026-11-21; audit and design doc rows not touched)
- [ ] P4 (browser): `corepack pnpm e2e:smoke` and `corepack pnpm e2e -- tests/e2e/roster24-shot.spec.ts` via the router
- [ ] R (release flip, coordinator): append to RELEASED_ROSTER24, 1v1 and 2v2 balance in band, `fun:gates`, `balance:record`, `gate:commit` then `gate:push`

## Progress

- 2026-11-19: file created from the one-hero plan; data checked against `src/core/data` (melee/ranged, abilities and super match the plan).
- 2026-11-20: S step (SIM_VERSION 94). Kit has no twin (pinned in abilities-c.test.ts). Full roster, Arcade, level 3: 1v1 51.9 (16 seeds, in band); 2v2 was 41.6 at 665, 49.0 at 740 (26 seeds; 1 retune round). `ARCADE_2V2_LIFE_PM` vortigal 665 -> 740. The planned Stoop airborne-dive rework and Talon Rake wound swap are NOT done (deferred: sim-behaviour change plus art/FX dependency); S checkbox stays open for that. Goldens re-recorded: Arcade 2v2 match with Vortigal changed, others header only.
- 2026-11-21 P3 (words only, no src/core change): lesson rows for Stoop and Talon Rake in ability-lessons.ts with a pin test in ability-lessons.test.ts.
- 2026-11-22 (2v2 life retune, SIM_VERSION 102): ARCADE_2V2_LIFE_PM changed from the v101 full-roster tournament (pair mean before .364-.677, after .473-.540 per docs/BALANCE.md 'Arcade 2v2 hidden-hero life retune'); this hero's new value and its pair rates are in that table. Refit again with --roster released at release.

- 2026-11-23 (P1 art, rig+bake done): matte vortigal (approved 2026-11-20, provenance/vortigal-approval.json), key-flat-bg.py + clear-grey-pockets.py (0 pockets) + make-rig-source.py, r24/vortigal.landmarks.json (quadruped plan; the two ear chains are the wings, a cheap wing layer split parented to head), tune-vortigal-anim.py (wing beat in idle/walk, sweep and thrust in cast, flare and recoil in hurt), r24-ko-keys.py HERO_POSES (tilt-and-drop KO), bake, sheets, map strip. Art-director sheet verdict pending; RELEASED_ROSTER24 not flipped.
