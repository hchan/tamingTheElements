---
status: done
added: 2026-11-13
priority: medium
---

# Morblass slot 3: Rime Urchin (trap, water)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A frozen urchin mine: spines extend when armed; touch freezes (stun 40 ticks) and deals 12.
- **Builds on:** Spike. Cooldown 550 ticks, duration 160 ticks after arming.
- **Counterplay:** Guard stops the freeze; Cleanse after; fire melts it in 20 ticks
- **Sim hook:** Spike with shorter stun, a lower hit and a `freeze` status tag for the view.
- **View:** reuse the Spike painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

## Findings (2026-11-28, scoping only, no src change; SIM_VERSION 122 at scoping time)

Where it stands today:
- There is no per-hero slot 3 in the sim. `trapKindOf` (`src/core/sim/systems/arcade/trap.ts`) picks the trap by ELEMENT, so Morblass (water) plants the common
  Puddle (`TrapKind.puddle`); Spike (kind 3) is the earth trap (Pax, Treenoc, Rokcore...). The key `slot3` still maps to Tag (`Cmd.swap1`,
  `src/game/input/key-map.ts`); the trap is its own command. "Builds on Spike" therefore means a new `TrapKind` (5, `urchin`) or a per-hero override, not a data row.
- Common trap constants are global, not per hero: `TRAP_COOLDOWN_TICKS` 500 (read by `sim/view.ts` line ~323, `systems/arcade/stun.ts` and `ui/screens/guide-data.ts`),
  `TRAP_LIFE_TICKS` by kind `[0,120,250,160,150]`, `TRAP_SPIKE_DAMAGE` 18, `TRAP_SPIKE_STUN_TICKS` 36, `TRAP_HIT_FLOOR` 20, `TRAP_TEAM_MAX` 2.
- Design row conflicts: stun 40 is LONGER than Spike's 36 (the sim hook says "shorter stun"); damage 12 is below `TRAP_HIT_FLOOR` 20 (the floor would lift it to 20 unless
  bypassed for kind 5); cooldown 550 vs 500 needs a per-kind cooldown (the HUD ring and `inTrapRecovery` assume one constant).
- "Fire melts it in 20 ticks": `douseTraps` only douses Puddle and Gust and is instant. A 20-tick melt is a new per-trap timer (extra `TrapF` field, `TRAP_STRIDE` change) or
  take the cheap route: douse instantly, as for Puddle (recommended; drop the 20 ticks from the design text).
- "Cleanse after": Cleanse (`cc.ts` `cleanseCc`, `cleanse.ts`) ends only roots, slows and silence, not hit-stun. A plain stun cannot be cleansed. The existing `iced` CC
  (`CcKind.iced`, `ICED_TICKS`, behind `withCrowdControl`) is the natural `freeze` tag, but would need to become cleansable (`cleansableCc` counts silence only).
  Decide: use hit-stun only (drop "Cleanse after") or route through `applyCc(iced)` and extend Cleanse.
- Guard stops the freeze: Spike already goes through `applyArcadeHit`, whose guard rules apply; test only.

Files for the sim slice (Opus planner to confirm):
- `src/core/data/arcade-traps.ts` (TrapKind urchin, per-kind life/cooldown/damage/stun, melt rule), `src/core/data/text-ids.ts` and the trap text (`trap-text.test.ts`).
- `src/core/sim/systems/arcade/trap.ts` (`trapKindOf` hero override, `castTrap` cooldown, `fireTrap` branch, `douseTraps` kinds), `hit.ts` (stun and floor for the new def), `stun.ts` and `sim/view.ts` (per-kind cooldown).
- AI: `src/core/agents/scripted-ai/arcade-ai-trap.ts`, `arcade.ts` (usage rule) and a coverage entry in `tests/repo/arcade-moves-coverage.test.ts`.
- View: `src/game/fx/trap-paint.ts`, `trap-fx.ts` (+ `trap-fx.test.ts`), `status-ring.ts` (freeze tag), `src/game/audio/arcade-cues.ts` (+ test), `a11y.test.ts` static pose, `src/ui/screens/guide-data.ts`, `src/game/hud/kit-names.ts`.
- Tests: `trap.test.ts` (lines 61-62 pin `TRAP_LIFE_TICKS` and the cooldown, and must change), `hit-defs.test.ts`, `arcade-trap.test.ts`, new urchin unit tests, `tests/e2e/arcade-trap.spec.ts` and `a11y-trap.spec.ts` for the browser pass.

SIM_VERSION and golden impact:
- Sim data change: bump `SIM_VERSION` (122 -> 123, `src/core/version.ts` changelog entry). Morblass is in Arcade goldens only if it plants a trap; the Morblass-vs-Wispera agent snapshot
  (`src/core/agents/agent-snapshot.test.ts`) and any replay where the AI plants as Morblass change. Expect `pnpm golden:record` (stated reason), `balance:record` and the arcade-numbers tests
  to move; run `balance:compare` first to see whether the Puddle -> Urchin swap shifts Morblass's rate (Water beats fire; see lavax-morblass-and-team-findings).
- Replace-not-add keeps the command format (no new `Cmd` bit, packet and replay formats unchanged).
- Sequencing: do after the shared per-hero slot-3 model (a hero -> trap kind/cooldown table) lands, since 12 sibling ideas need the same table; building it per hero would collide on `trap.ts`.

Follow-ups (max 2):
1. Opus planner: the shared per-hero slot-3 trap table (kind, cooldown, life, damage, stun per hero) in `arcade-traps.ts`/`trap.ts`/`view.ts`, which Morblass's Urchin is then the first data row of.
2. Decide the Cleanse question (freeze as `iced` CC and cleansable vs plain stun) and the 20-tick melt (recommend instant douse) before the design table text is final.

- 2026-12-10 progress: dark slice built (RIME_URCHIN_ENABLED=false, Spike variant, TRAP_URCHIN_DEF, fire douse, tests in trap-urchin.test.ts); see [done twin](../done/morblass-rime-urchin-dark-slice.md). Stun is 36 plain hit-stun, no Cleanse; SIM_VERSION and goldens unchanged.
- 2026-12-10 closing check: `RIME_URCHIN_ENABLED = false` (default OFF) in src/core/data/arcade-traps.ts, stepped in src/core/sim/systems/arcade/trap.ts. Still open: flag flip with SIM_VERSION bump and golden re-record, dedicated painter, Help text, balance pass. Stays in brainstorm until the flip.
- 2026-12-10 progress: AI usage rule built dark (`urchinPlantWanted`, `ARCADE_AI_URCHIN_ON = false`; [ai-rime-urchin-rule](../done/ai-rime-urchin-rule.md)).
- Progress (2026-12-10): balance measured with both urchin flags on, see [morblass-rime-urchin-balance-measure](../done/morblass-rime-urchin-balance-measure.md): 1v1 and 2v2 both pass the 5pp gate (Morblass -0.8pp / -2.2pp), control exact; flip with SIM bump is the remaining step.
- 2026-12-11 progress: 2v2 re-measured at 64 seeds, flags on vs off: GO, Morblass +1.1pp (the 8-seed -2.2pp was baseline noise), largest move durrok +3.8pp, 0 stalemates and timeouts; see [morblass-rime-urchin-2v2-64seed](../done/morblass-rime-urchin-2v2-64seed.md).
- 2026-12-11 progress: dedicated painter built dark (`src/game/fx/rime-urchin-paint.ts`, hooked in `paintTrap`, gated on RIME_URCHIN_ENABLED + owner morblass); see [morblass-rime-urchin-painter](../done/morblass-rime-urchin-painter.md).
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](../brainstorm/trap-flags-core-export.md)) remain.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [rime-urchin-paint.ts](../../src/game/fx/rime-urchin-paint.ts)), AI rule ([ai-rime-urchin-rule](../done/ai-rime-urchin-rule.md), match tests [ai-lava-maw-urchin-match-tests](../done/ai-lava-maw-urchin-match-tests.md)), balance GO ([morblass-rime-urchin-2v2-64seed](../done/morblass-rime-urchin-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `RIME_URCHIN_ENABLED`. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit).
- 2026-12-12 progress: audio cue recipe built standalone (`src/game/audio/rime-urchin-cue.ts`, `urchinCueOf`; arm click + frost shatter); hook-up into arcade-cues waits for the grave-tusks cue branch.
- 2026-12-12 progress: urchin cue hooked into `pickCues` (`urchin` flag after `tusks`, passed by arcade-setup from RIME_URCHIN_ENABLED; arm and trigger replace the Spike cues for Morblass); flag still off, so no change in play.
- 2026-12-12 progress: Help counterplay text added (`morblass` in SIGNATURE_TRAP_COUNTERPLAY); design table now says stun 36 ticks, Guard blocks, no Cleanse.
- 2026-12-12 go-live: flags flipped (RIME_URCHIN_ENABLED, ARCADE_AI_URCHIN_ON true), SIM_VERSION 163; Arcade only, 12 damage, stun 36, cooldown 550, instant fire douse. Balance baselines re-recorded; see the commit.
