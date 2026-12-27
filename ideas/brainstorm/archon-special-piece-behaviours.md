---
status: idea
added: 2026-11-12
priority: medium
---

# Per-piece quirks

Source of the idea: Archon II. Chimeras switch ranged and melee, krakens' shots weaken with distance, sirens must stand still, gorgons drain speed, firebirds can abort attacks. Mine these for new hero kits and ability variants.

## Progress

- 2026-12-23: Firebird abort for in-flight shots built dark (`abortShots`, window 6 ticks estimate, behind `CAST_ABORT_ENABLED`; see [firebird-abort-shots-dark-1223](../done/firebird-abort-shots-dark-1223.md)).
- 2026-12-10: the three dark quirk flags are documented in FUN-DESIGN 2.33 and pinned by a test (see [archon-quirk-flags-doc](../done/archon-quirk-flags-doc.md)).
- 2026-12-10: slice C view step done dark: `falloffAlphaPm` feeds `alphaPm` in the render view (see [projectile-falloff-view-alpha](../done/projectile-falloff-view-alpha.md)).

Gap table (read-only audit 2026-11-29, main 2f143c912; no code changed). "Sim" means a change under src/core and a SIM_VERSION bump; "presentation" means src/game or src/ui only.

| Archon II quirk | State | Evidence | Kind of change |
| --- | --- | --- | --- |
| Chimera: switches ranged and melee | missing | `HERO_STYLE` is one fixed melee or ranged row per hero (`src/core/data/hero-style.ts:6-10`); the Arcade sim reads it for Charge and weather (`systems/arcade/meter.ts`); changing a row changes the sim. A kit mixing both would need a per-cast style, not a per-hero flag. | sim |
| Kraken: shots weaken with distance | partial | Fire Blast only, Arcade only: full damage 20 steps, then -10 pm per step down to a 450 pm floor (`src/core/sim/arcade-numbers.ts:169-180`), already drawn as fade and growth (`src/game/views/projectile-view.ts:155`) and described in Help/hero panel (`FIRE_BLAST_FALLOFF`, `src/core/data/text-ids.ts:96`). No other projectile (Sonar Blast, Icicle, Boulder Roll) has falloff. | sim for new heroes or abilities; presentation exists |
| Siren: must stand still to attack | missing | No cast-while-stationary rule or root-on-cast in the data or `systems/`; the only "Siren" is the Wispera super, Siren Gale, which drains (`src/core/data/arcade-supers.ts:88`, `drainPm: 50`). Wispera's kit is `sonar-blast` + `steal-health` (`src/core/data/characters.ts:31`) with no stand-still cost. | sim |
| Gorgon: drains speed | partial | Slow exists as status: Puddle `TRAP_PUDDLE_SLOW_PM = 500` (`src/core/data/arcade-traps.ts:57`), tidal super slow `SUPER_TIDE_SLOW_TICKS = 40` (`arcade-supers.ts:58`), Ice Blast chill slow (`systems/arcade/cc-iced.test.ts:79`). Gale is a speed buff for air heroes (`elemental-buff.ts:31`, `ELEMENTAL_SPEED_PM = 1300`). Missing: a hit that transfers speed (victim slowed while the attacker speeds up) and a per-hit stacking slow. | sim |
| Firebird: can abort an attack | partial | Only the dash-to-attack cancel (`src/core/sim/systems/arcade/dash.ts:66-73`, `DASH_ATTACK_CANCEL_FROM`) and the post-hit dash cancel (`DASH_CANCEL_TICKS = 10`). No hold-to-abort of a wind-up or an in-flight cast. | sim |
| Drain (adjacent, not listed in the idea) | exists | Supers heal the caster `drainPm` of damage (`systems/arcade/super.ts:118`); Steal Health is a melee heal (`systems/melee.ts:34`). | n/a |

Result: every missing or partial row is sim work. The one presentation-only gap, making existing quirks visible, shipped as slice A below.

## Next step (2026-12-24)

Nothing is left for this year. The measurement ([cast-abort-fresh-press-measure-1224](../done/cast-abort-fresh-press-measure-1224.md)) said GO and the Guard feint (Firebird abort, swing and shot) is live at SIM_VERSION 182 ([cast-abort-golive-1225](../done/cast-abort-golive-1225.md)).

Not planned this year, and not finished: the Siren stand-still and Kraken falloff are built but switched off (`STILL_CAST_ENABLED`, `PROJECTILE_FALLOFF_ENABLED`, both false) and were never measured. The Chimera style switch and the Gorgon speed transfer were never built. To pick one up: choose the real hero entries, measure, then flip with a SIM_VERSION bump, golden:record and balance:record.

Follow-up slices (these are slices of this idea; each gets its own file when taken):

- DONE slice A (merge 1c35680da; shipped in `src/ui/screens/hero-panel.ts`, `hero-panel.dom.test.ts`; progress 2026-12-08: verified, dom test green) (was: sim no, ready brief): "Quirks" line in the hero panel. Goal: show the existing per-hero quirks (Fire Blast falloff, super drain share, slow sources) as a one-line chip row so players learn them. Files: `src/ui/` hero-panel module and its dom test only (read `FIRE_BLAST_FALLOFF` and `ARCADE_SUPERS` through `@core/menu-index`; if a needed export is missing, stop and file an idea, since `src/core` is off limits). Tests: dom project test asserting the chip row for fiara (falloff) and wispera (drain), and none for a hero with no quirk. Acceptance: `pnpm gate:fast`, `pnpm exec vitest run --project dom`, a real-game screenshot of the panel; never show the words Classic, Arcade, ruleset or Capture.
- PARTIAL slice B, Siren stand-still: the switched-off half shipped ([siren-still-cast-dark](../done/siren-still-cast-dark.md): `STILL_CAST_ENABLED = false`, `stillCastTicks` on Fire Blast, `isStillCast`). Go-live is not planned this year.
- PARTIAL slice C, falloff and abort: the switched-off halves shipped ([projectile-falloff-table-dark](../done/projectile-falloff-table-dark.md): `PROJECTILE_FALLOFF_ENABLED = false`; [firebird-cast-abort-dark](../done/firebird-cast-abort-dark.md) and [firebird-abort-shots-dark-1223](../done/firebird-abort-shots-dark-1223.md): `CAST_ABORT_ENABLED = false`, melee wind-ups and just-fired shots, a fresh Guard press required since 0e69e1a01). The faded-shot view is done (`falloffAlphaPm` in `src/core/sim/view.ts`). The abort measurement is the next step above; falloff go-live is not planned this year.

## Outcome

Declined on 2026-12-27. The part of this idea that reaches a player is shipped; the rest is not planned.

- Live: the Firebird abort, as the Guard feint (`CAST_ABORT_ENABLED = true` in `src/core/sim/systems/arcade/cast-abort.ts`, SIM_VERSION 182, [cast-abort-golive-1225](../done/cast-abort-golive-1225.md)); the "Quirks" line in the hero panel (merge 1c35680da, `src/ui/screens/hero-panel.ts`, `hero-panel.dom.test.ts`); Fire Blast distance falloff.
- Built but switched off and never measured: the Siren stand-still cast (`STILL_CAST_ENABLED = false`) and the wider Kraken projectile falloff (`PROJECTILE_FALLOFF_ENABLED = false`), both in `src/core/sim/arcade-numbers.ts`.
- Never built: the Chimera melee/ranged switch and the Gorgon speed transfer.
- What a player loses: four Archon-style hero quirks. No screen was found that promises them. Each would be sim work with a SIM_VERSION bump and new goldens and baselines.
