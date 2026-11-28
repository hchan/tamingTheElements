---
status: in-progress
added: 2026-11-13
---

# Wispera slot 3: Mote Swarm (minion, air)

Part of [action-bar-rethink-hero-kits](../brainstorm/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A cloud of pale gnat-lights orbits the foe, stealing 1 hp per 12 ticks and healing Wispera (capped at 10 hp total).
- **Builds on:** Gust (mobile). Cooldown 650 ticks, duration 150 ticks after arming.
- **Counterplay:** Cleanse disperses it; area attacks (tornado, wind-cone, hurricane) kill it; Dash does not shake it
- **Sim hook:** `chase` flag plus orbit radius 24 px; steal and heal through the existing steal-health path.
- **View:** reuse the Gust painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

## Findings (scoping, 2026-11-28; no src/core change)

Status: not done. Wispera's slot 3 today is the generic element trap: `trapKindOf` (src/core/sim/systems/arcade/trap.ts) returns the hero element, so she plants a plain Gust (`TrapKind.gust`, 150 ticks, cooldown `TRAP_COOLDOWN_TICKS` 500). No `chase`, minion or per-hero trap code exists anywhere in `src/core` (`git grep chase` finds nothing in sim or data). The curomo Brine Leech row needs the same `chase` flag, so the minion foundation is shared by at least two ideas.

What exists to reuse:
- Trap table: `TRAP_WORLD_MAX` 4 entries of `TRAP_STRIDE` 7 ints (`TrapF` kind, x, y, team, armAt, endAt, owner) in src/core/sim/state.ts; table is in the `arcade` Int32Array, so a stride change shifts `HAZARD_BASE`/`ARCADE_LENGTH` (Arcade only; Classic array is zero length).
- `stepTraps` / `fireTrap` / `endTrap` / `douseTraps` in trap.ts (229 lines); `castTrap` hard-codes cooldown and life from `TRAP_COOLDOWN_TICKS` and `TRAP_LIFE_TICKS[kind]`.
- The "existing steal-health path" is the Classic melee code (src/core/sim/systems/melee.ts line ~185: `applyHit` then `computeHeal` on the caster). It is not callable from the Arcade trap system, and Arcade damage goes through `applyArcadeHit` (hit.ts). A small drain helper (damage 1 via `applyArcadeHit` or a direct hp change, heal via `computeHeal`) is needed; the design text understates this.
- Cleanse (arcade/cleanse.ts) is the victim's own cast; it clears root, trap slow, CC, over-time. "Cleanse disperses it" needs the mote to count in `cleansableCount` and to be ended in `castCleanse`.
- Area kill: `douseTraps` already ends enemy Puddles/Gusts from fire; the same call site pattern can take tornado / wind-cone / hurricane boxes.

Gaps and decisions for the planner:
1. Per-hero kind: a new `TrapKind.moteSwarm = 5` chosen by hero id (not element) so the other air heroes keep Gust. `trapKindOf` range check (`fireBomb..gust`) and `TRAP_LIFE_TICKS` need the new index; cooldown 650 needs a per-kind or per-hero table.
2. Per-trap state: orbit/chase position (x, y exist; tick-by-tick step toward foe at integer speed, no trig: orbit radius 24 px via a fixed 8-point LUT), drained-hp counter for the 10 hp cap, next-steal tick. Two new `TrapF` fields means `TRAP_STRIDE` 9. Alternative: reuse `armAt`/`endAt` plus one packed field to keep 8.
3. `inSquare` trigger path: the swarm must never "fire once and free"; it is a puddle-like persistent branch in `stepTraps` (like the Puddle) with a steal tick every 12 ticks while within 24 px.
4. Wire points outside the sim: `trap-paint.ts` (src/game/fx, dedicated painter), `trap-fx.ts`, `arcade-cues.ts` (audio), `view.ts` traps stride (TRAP_VIEW_STRIDE), `observation.ts` trap list, `arcade-ai-trap.ts` (AI usage rule: counter by area attack; `arcade-ai-trap.ts` line ~157 only knows puddle and gust), `data/trap-text.ts` plus Help/Guide text (`trap-text.test.ts` pins coverage).
5. Balance: heal 10 hp total at 650 cooldown is small; expect the first numbers to hold, but `balance:record` is required because the Hard/Normal AI will cast it.

Impact:
- Sim change: yes, Arcade only. SIM_VERSION 122 -> 123 (`src/core/version.ts`, with a stated re-record reason line).
- Goldens/baselines: every Arcade golden and baseline with wispera casting a trap changes (tests/fixtures/balance/arcade-baseline.json, arcade-full-baseline.json, arcade-2v2-baseline.json; arcade goldens under tests/fixtures/replays containing wispera). If the stride grows, every Arcade golden hash changes via `ARCADE_LENGTH`, so prefer packing into the current 7 ints if the planner wants a narrow re-record. Classic hashes unchanged.
- Files: src/core/data/arcade-traps.ts, src/core/sim/state.ts, src/core/sim/systems/arcade/trap.ts (likely split into trap-minion.ts to stay small), cleanse.ts, a hit/drain helper, src/core/sim/view.ts, src/core/agents/observation.ts, arcade-ai-trap.ts, src/game/fx/trap-paint.ts, trap-fx.ts, arcade-cues.ts, trap-text.ts, docs/design/signature-traps.md, docs/REPO-MAP.md.
- Tests: trap.test.ts (steal tick every 12, 10 hp cap, 150-tick life, owner KO ends it, Dash does not shake it, Cleanse ends it, area box kills it), cleanse.test.ts, trap-text.test.ts, arcade-trap.test.ts (AI), an ability-usage coverage test, then goldens and `balance:compare`.
- Size: over 450 LOC with view and painter; split sim (S1) and view/audio/Help (S2).

Follow-ups (max 2):
1. Opus planner: shared minion foundation (`chase` kind, per-hero trap kind, per-kind cooldown and life tables, packed state) designed once for curomo Brine Leech and wispera Mote Swarm; one sim claim, one SIM_VERSION bump.
2. After the sim lands: S brief for the Mote Swarm painter, audio cue, Help/Guide text and reduced-motion pose (no sim files).
