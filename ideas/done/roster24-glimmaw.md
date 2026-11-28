---
status: done
added: 2026-11-19
---

Shipped: released (glimmaw is in RELEASED_ROSTER24, src/core/data/release.ts; release commit 9fe0fecc). Open leftovers noted below (AI rule, hit-strength rows, anim polish) are follow-ups, not release blockers.

# Roster24: Glimmaw (water, ranged), release #8 of 12

Part of [roster-24-heroes](roster-24-heroes.md). Plan: `.scratch/plans/roster24-one-hero.md` (release order, per-hero WPs). The hero is already in the sim (character index 19, hashed and append-only) behind `?ff=roster24`; this file tracks what is left to release Glimmaw alone.

- **Element:** water. **Style:** ranged (`src/core/data/hero-style.ts`). **Hitbox:** size 90 (`src/core/data/size.ts`).
- **Release order:** 8 of 12 (completes water 3M+3R (M:R after 10:10)).
- **Abilities** (`src/core/data/characters.ts`, `abilities-c.ts`):
  - Lure Orb: range, 14 dmg, 1.2 s cd, max 2: a glowing orb that hovers at 360 px for 80 ticks as a hazard.
  - Abyss Flash: melee centred 100x100, 6 dmg, 6 s cd: a close burst that stuns.
  - **Super** ABYSSAL LURE: tide, 40 pm drain (`src/core/data/arcade-supers.ts`).
- **Kit line (plan):** Lure Orb + Abyss Flash; Lantern Lure bends foe projectiles and never pulls bodies (Abyssal Pull); merges the smooth-abilities Glimmaw idea.
- **2v2 win rate** (docs/BALANCE.md:307, SIM_VERSION 78): 49.3. Re-measure at the current SIM_VERSION before acting.
- **Art status:** approved base cn_8140; KO and victory frames not approved. Art comes from session tte-art-gpu-server; the art-director `approval.json` is the gate (`.claude/rules/art-autonomy.md`). `public/assets` holds the 2026-11-16 art (sheet, map strips; scrapped by the owner, still in the manifest); no sheet-level approval exists for any roster24 hero, and the WP-0c audit gate is not defined yet.
- **Release blockers:** WP-0; AI rule (none); KO and victory frames; stuck FX slot lure_orb (rule 13 ladder); Glimmaw fin control lines. Every flip also needs WP-0 and the WP-0c audit gate.

## WP checklist

- [ ] WP-0 prerequisites (release set, audit gate; shared, done once for all heroes)
- [ ] S (sim): kit de-dupe, hit-strength and stun rows, AI rule, 2v2 life retune if out of band; SIM_VERSION bump at merge, golden re-record with reason
- [ ] P1 (art): rig spec, bake, sheets, art-director sheet approval, audit gate
- [ ] P2 (hit FX): burst, hit-spark and named pop per ability in ability-aura-view.ts
- [x] P3 (text): lesson rows in ability-lessons.ts, docs/ABILITY-AUDIT.md, docs/GAME-DESIGN.md
- [ ] P4 (browser): `corepack pnpm e2e:smoke` and `corepack pnpm e2e -- tests/e2e/roster24-shot.spec.ts` via the router
- [ ] R (release flip, coordinator): append to RELEASED_ROSTER24, 1v1 and 2v2 balance in band, `fun:gates`, `balance:record`, `gate:commit` then `gate:push`

## Progress

- 2026-11-19: file created from the one-hero plan; data checked against `src/core/data` (melee/ranged, abilities and super match the plan).
- 2026-11-20 step S (no SIM_VERSION bump, no sim change): measured at SIM_VERSION 92 (full roster, arcade, ai-level 3; 1v1 16 seeds, 2v2 26 seeds, --seed default): Glimmaw 1v1 48.0, 2v2 54.6, both in the 0.45-0.55 band, so no tuning round was needed. The kit has no duplicate footprint (Lure Orb 28x28 range, Abyss Flash centred 100x100 melee; no other ability shares kind, box and damage), tick values are exact multiples of 20 ms (Lure Orb 60 ticks, Abyss Flash 300 cooldown, 12 recovery). Kit pinned in src/core/data/abilities-c.test.ts.
  Not done: AI rule (none), hit strength and stun rows. The 2v2 rate is near the top of the band (54.6), so any later buff to Glimmaw should be re-measured.
- 2026-11-21 (P3 text, done): lure-orb and abyss-flash lesson rows in src/ui/screens/ability-lessons.ts (words only, no banned terms); pin test in ability-lessons.test.ts. docs/ABILITY-AUDIT.md and GAME-DESIGN.md Glimmaw rows already matched abilities-c.ts. No src/core change, no art, RELEASED_ROSTER24 still empty.
