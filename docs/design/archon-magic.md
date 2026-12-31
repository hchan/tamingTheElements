# Archon magic resource (slow-regen pool for utility spells): design

Status: live since SIM_VERSION 181 (2026-12-25): `MAGIC_ENABLED` is true, so production Arcade matches set `withMagic`; players see the pool as "orbs". Design decided 2026-12-14 (owner delegated design decisions); slice M2a built the dark `withMagic` flag first (SIM_VERSION 168). The slice list below is the build plan as it was written. Idea:
`ideas/done/archon-magic-resource.md`. Related: `ideas/done/archon-freeze-heal-remove.md`,
`ideas/done/archon-adept-minion-foundation.md`. Source: Archon II, a slow magic pool for spells (heal, freeze,
unfreeze, remove) kept apart from the super meter, so the super stays a payoff. Arcade only; Classic hashes must not move.
The costs and regen passed the magic-on vs magic-off measurement (`ideas/done/magic-measure-golive-1224.md`; AI fights, 3v3 not measured); the live values are in `src/core/data/arcade-magic.ts`.

## What is live

This section describes the game as shipped; the rest of the file is the design record. Numbers come from
`src/core/data/arcade-magic.ts`.

- **Switch.** `MAGIC_ENABLED` is true, so World Tour, Versus and Online matches run with `withMagic`.
- **Pool.** One per team, shared by tag partners: 3 orbs at most, 1 orb at every round start, 1 more per 500 unfrozen
  fight ticks (10 s). Hit-stop, super freezes, KO slow motion and anything outside the fight hold it. Hits and casts
  never add to it, and the super meter is untouched.

| Spell | Cast with | Cost | Lock after a cast | Effect |
| --- | --- | --- | --- | --- |
| Cleanse | Cleanse | 1 orb | 100 ticks (2 s) | ends your own roots and slows |
| Partner Cleanse | Down + Cleanse | 1 orb | team support pool | the same, for a partner |
| Bench Heal | Down + Element | 1 orb | team support pool | heals the benched partner |
| Freeze | a water hero's Element | 2 orbs | 500 ticks (10 s) | 40-tick root on a foe within 480 px across and 160 px up or down |
| Ember | a fire hero's Element | 1 orb | 750 ticks (15 s) | 250-tick damage buff |
| Gale | an air hero's Element | 1 orb | 1750 ticks (35 s) | 250-tick speed buff |
| Stoneskin | an earth hero's Element | 1 orb | 1750 ticks (35 s) | 250-tick damage reduction |
| Remove | a void hero's Element | 1 orb | 100 ticks (2 s) | destroys the nearest foe trap within 480 px |

- **Remove reach.** No pickable hero is void, so only the Eternal Void boss can cast it; Help lists no row for it.
- **Refusal.** A short pool refuses the cast, spends nothing and keeps the press. A line above the action bar says why
  ("Freeze needs 2 orbs", "Cleanse needs 1 orb"), and the slot shows "Needs N orbs".
- **HUD and Help.** Three orbs and a count word under each team's health bar (`src/game/hud/magic-orbs-view.ts`); Help has a
  Magic table. Tester mode has full and empty orb cheats.
- **Flag off.** `DEFAULT_SIM_FLAGS.withMagic` stays false: replays and tests without the flag keep the old cooldowns.

## Facts the design rests on (before magic, when it was designed)

- SIM_VERSION is 194 (`SIM_VERSION` in `src/core/version.ts`; 167 went to the Lavax Magma Vent go-live 168 to M2a 169 to the Dust Devil go-live 170 to the static go-live and 171 to the Homing gem fix and 172 to the Hard AI ease A2 and 173 to the Hard lunge press and 174 to the delayed hyper go-live and 175 to the Gnarlroot go-live and 176 to the Resonance Chime go-live and 177 to the Stone Husk go-live and 178 to the Apocalypse hold go-live and 179 to the Easy and Normal rock slide fix and 180 to the 2v2 AI self-Cleanse fix and 181 to the magic go-live 182 to the Guard feint go-live 183 to the partner assist go-live 184 to the Mote Swarm go-live 185 to the computer opponent's stand-still rules 186 to the day-phase damage go-live 187 to the Super combo life limit go-live 188 to the knockout fixes 189 to the computer opponent's reach and first-move rules 190 to the arena-limit fixes 191 to the adding-up effects and turned shot boxes 192 to the Run boost go-live 193 to runs going round rocks and 194 to computer opponents that stood still).
- All 17 original command bits are taken, and bit 17 `assist` (dark, `yAssist`) widened the mask (`src/core/sim/commands.ts`: `CMD_MAX = 0x3ffff`); Arcade already names bit 9
  `cleanse` (common slot, every hero) and bit 10 `elemental` (Ember / Cleanse / Gale / Stoneskin). A new spell
  button would widen the command to 18 bits (replay RLE, net codec, `inputMaskFor`, keyboard, pad, touch): avoid.
- Related ideas: `archon-freeze-heal-remove.md` (freeze rider dark behind `FREEZE_RIDER_ENABLED`, ally heal shipped
  as support-bench-heal, remove parked on minion kind 6 go-live), `archon-adept-minion-foundation.md` (minion kind 6
  live since SIM_VERSION 184, `MINIONS_ENABLED = true`).
- Template for a per-team integer resource: Arcade `weatherCharge` (0..1000 per mille, integer adds, spent to 0,
  reset each round; DETERMINISM.md "Weather").
- Today's spell pacing (all free, cooldown only): Cleanse `CLEANSE_COOLDOWN_TICKS` 500 per character (`cleanseReadyAt`);
  elemental `ELEMENTAL_COOLDOWN_TICKS` [-, fire 1750, water 1250, earth 1750, air 1750, void 0] per character
  (`elemReadyAt`, buff `ELEMENTAL_TICKS` 250); partner Cleanse and bench Heal (Down chords) on the team support pool
  (`ArcadeT.supportReadyAt`, heal 400). Water's elemental is a second Cleanse; void heroes have no elemental.
- The hyper meter's only non-super spenders are snapback (`SNAPBACK_COST`, 1 bar) and counter swap (2 bars), both
  tag-team moves (`systems/arcade/snapback.ts`, `swapSystem` in `systems/swap.ts`).
- SimFlags today (14, see `DEFAULT_SIM_FLAGS` in `src/core/flags.ts`): experimentalRunBoost, experimentalRunStunBreak,
  elementalAdvantage, testerCapture, rulesetArcade, walkAboveActionBar, walkSwapInPlace, withCrowdControl, withMagic, withOverTime,
  withSummons, withWeather, xTrainingHitStun, yAssist (the cap is 16 bits). Production Arcade sets them in `arcadeSetup` in `src/game/app/arcade-setup.ts` and
  `demoMatch` in `src/game/scenes/arena-logic.ts`; goldens in `tools/gen/record-golden.ts` and `tools/gen/arcade-moves.ts`;
  balance in `tools/sim/run-match-sim.ts`.
- File sizes: `src/core/sim/view.ts` under 600 lines (already over 500), `src/core/agents/observation.ts` under 600 lines (already over 500: add reads
  through a helper, net growth at most 3 lines each). No source line-cap test exists (only CSS, 800).

## Decisions (1 to 15)

1. Scope: one pool per TEAM (`ArcadeT.magic`), shared by tag partners, like the hyper meter.
2. Size: Int32 0..`MAGIC_MAX` 3000 = 3 orbs of `MAGIC_ORB` 1000 (estimate).
3. Regen: +`MAGIC_REGEN` 2 per unfrozen fight game tick (1 orb per 10 s, today's Cleanse pace); no gain from hits,
   casts or damage, so it stays a slow clock independent of the super meter.
4. Rounds: set to `MAGIC_START` 1000 (1 orb) for both teams at every round start; no carry-over (weatherCharge rule).
5. Spell set, no new command bit (all 17 are taken): Unfreeze = the common Cleanse (bit 9) and partner Cleanse
   (Down + 9); Heal = the bench heal (Down + 10); Freeze = water's elemental (replaces its duplicate Cleanse);
   Remove = void's elemental (void has none today); Ember, Gale, Stoneskin stay the fire, air, earth elementals and
   become spells too.
6. Costs (live values, one table `MAGIC_SPELLS` in src/core/data/arcade-magic.ts): Cleanse 1000, partner Cleanse
   1000, Heal 1000, Remove 1000, Freeze 2000, Ember 1000 (retuned from 2000), Gale 1000 (retuned from 2000), Stoneskin 1000.
7. Pacing: with magic on, each spell's cooldown is replaced by its table `lockTicks` (live values: Cleanse 100, Remove
   100, Freeze 500, Ember 750, Gale and Stoneskin 1750); partner Cleanse and Heal keep the team support pool as today. With
   magic off every cooldown is today's, bit for bit.
8. Refusal: short of magic is refused like a cooldown (press stays buffered <= 8 ticks, nothing spent, no event);
   magic is checked BEFORE `startSupport` stamps the support pool and before `usePress`.
9. Freeze (the CC call): a 40-tick ROOT (live value; can still attack, guard, Cleanse), written exactly like Snag's
   root so `expireRoots` grants the usual `rootImmuneUntil`; refused (no spend) into root immunity, on an
   invulnerable or dashing target, or with the foe's controlled hero outside 480 px on x / 160 px on y (per-axis
   integer compares); guard and parry do not stop it; Cleanse ends it. It never chains with Snag or Kelp Lash.
10. Remove: destroys the nearest FOE trap-table entry (every trap kind; summons too once minion kind 6 is live)
    within 480 px Manhattan of the caster's centre, ties to the lowest table index; refused (no spend) without a
    target; the trap's normal end event fires so trap views fade it.
11. Super meter untouched: magic never feeds or drains it; snapback and counter swap stay on the hyper meter (tag
    moves, not spells; revisit only if measurement shows supers starved).
12. Switch: a default-off SimFlag `withMagic` (Arcade only; ignored without `rulesetArcade`). It is recorded in replay
    headers and the online handshake for free; go-live = the launchers set it after measurement.
13. AI: observation folds magic into the existing readiness numbers (`cleanseIn`, `elemIn`, the support readiness)
    as max(lock left, ticks to afford), so today's AI rules keep working; only water (Freeze) and void (Remove) need
    new cast rules.
14. HUD: 3 orbs per side under the hyper meter (filled vs hollow shapes plus a number, not colour alone; no pulse
    under reduced motion); the action bar dims Cleanse / Elemental when short with the note "Needs N orbs".
15. Words: Magic, orb, Cleanse, Heal, Freeze, Remove, Ember, Gale, Stoneskin. Never Classic, Arcade, ruleset or
    Capture (Snag replaces Capture). `withMagic` is internal only.

## SimState / abil (CLAUDE.md Int32Array gotchas)

- New: ONE Int32 per team, `ArcadeT.magic = 26`, `ARCADE_T` 26 -> 27, indexed
  `s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.magic]` (copy the `idx` helper of
  `systems/arcade/support.ts`). NOT `SimState.teams` (Classic per-team block, `TEAM_STRIDE` 2), NOT `SimState.team`
  (per-ENTITY team index), NOT `SimState.abil` (per-character cooldowns of primary/secondary/Capture via
  `cooldownIdx`). `tests/repo/no-team-block-alias.test.ts` must stay green.
- No new entity field and no `abil` change: spell locks reuse `ArcadeE.cleanseReadyAt` (24) and `elemReadyAt` (22);
  the support pool stays `ArcadeT.supportReadyAt`.
- `SimState.arcade` is length 0 in Classic: every read uses `?? 0` and every helper returns early unless Arcade and
  `withMagic`. With the flag off the field is always 0 (pin with a property test).
- `ARCADE_T` + 1 moves `ARCADE_WORLD_BASE` by `TEAM_COUNT`: every world index moves; code uses named constants, but
  `git grep -nE "ARCADE_(T|LENGTH|WORLD_BASE)\b" tests tools` for pinned numbers before landing.
- Round reset: if `round.ts` fills the team block wholesale, write `MAGIC_START` after the fill (next to
  `weatherCharge = 0`, `systems/arcade/round.ts`); check round 1 gets it too (createMatch vs first `roundStarted`).
- Snapshot, restore, hash, rollback and netcode need no code: the Arcade block is copied and hashed whole.

## SIM_VERSION, goldens, balance

- M2a (flag + field): SIM_VERSION 166, Arcade only, Classic bit-identical (empty Arcade block, no Arcade flags; Classic
  goldens header only, `classic-hash-pins` green). ALL Arcade goldens re-recorded, reason: "hashed Arcade team block
  grew by one Int32 (ArcadeT.magic) and the withMagic flag shifts the world flag bits of withOverTime, withSummons and
  withWeather; inputs and events unchanged". Acceptance: every golden's input stream and event log identical, only
  hashes and the header move; `balance:compare` +0.0 pp for all heroes (re-record baselines only for a header).
- M2b..M9: behaviour changes only under `withMagic`, which no launcher, golden or baseline sets yet: no bump, existing
  fixtures untouched (golden suite green proves it). M9 ADDS a new golden at 166.
- M11 go-live (done at SIM_VERSION 181, not 167 as planned): reason "magic go-live: production Arcade sets withMagic; balance measured GO first
  (M10 note)". `record-golden.ts` production-like sets and `run-match-sim.ts` add `withMagic`, so those Arcade goldens
  and the Arcade baselines (1v1, full roster, 2v2) are re-recorded; hand-authored goldens keep their own flags.
- GO bar for M10 (repo precedent): 1v1 and 2v2 64-seed, no hero beyond 5.0 pp; otherwise tune `MAGIC_SPELLS` (data,
  flag still off, no bump) and re-measure.

## Slices (all built; kept as written)

Can start NOW, before any sim change (no hash change, nothing in the sim reads them):

- M1 data + pure math. Built: src/core/data/arcade-magic.ts (MAGIC_MAX/ORB/REGEN/START, `MagicSpell` enum,
  `MAGIC_SPELLS {cost, lockTicks}`, FREEZE_TICKS 40, FREEZE_RANGE_X 480 / Y 160, REMOVE_RANGE 480), new
  src/core/sim/systems/arcade/magic-math.ts (`regenStep`, `canAfford`, `spend`, `ticksToAfford` with integer
  `Math.ceil`, `orbsOf`), test. If the HUD will import constants, one export line in `src/core/index.ts` (SHARED file:
  `pool:check --shared src/core/index.ts`); otherwise the view carries the numbers. sim: no.
- M6a orb model (pure HUD). New `src/game/hud/magic-orbs.ts` (value -> 3 orb fills, dim flag per spell cost, label
  "Magic N") + test. sim: no.
- M10a tools: built (already existed as `TTE_SIM_FLAGS`; runner-level test added in tests/repo/run-match-sim.test.ts).
  Usage: `TTE_SIM_FLAGS=withMagic=1 pnpm sim:match ...` vs `TTE_SIM_FLAGS=withMagic=0`; same variable for
  `pnpm balance:compare` (it prints a WARN; `balance:record` refuses it). Unknown names throw; `withMagic` is
  accepted once M2a adds it to SimFlags. sim: no.

Sim chain (one sim slot at a time, each after the previous merge; no sim brief while the night is NOT PUSHED):

- M2a flag + field (RISK ROW, gate:commit in the worktree): `src/core/flags.ts` (`withMagic` in SimFlags,
  DEFAULT_SIM_FLAGS, decodeFlags), `src/core/sim/state.ts` (`ArcadeT.magic`, ARCADE_T 27, doc line),
  `src/core/version.ts` (166 + reason); companions: `src/core/sim/sim-property-kit.ts` (`withMagic: fc.boolean()`),
  `pnpm golden:record` (Arcade re-record), DETERMINISM.md paragraph. Tests: flags encode/decode order, state layout,
  property "flag off => magic stays 0".
- M2b regen + reset: new `systems/arcade/magic.ts` (`magicOn`, `magicOf`, `regenMagic`, `resetMagic`,
  `trySpell(world, team, spell)` returning the lock or refusal), `systems/arcade/input.ts` (call `regenMagic` in the
  unfrozen branch beside the guard regen, fight phase only), `systems/arcade/round.ts` (call `resetMagic` beside
  `weatherCharge = 0`). Tests: regen only in fight and unfrozen (hit-stop and KO slow-mo hold it), cap, round reset,
  two teams independent, snapshot mid-regen restores the same future.
- M3 spend gates: `systems/arcade/cleanse.ts` (self + partner: magic checked first, lock from the table),
  `systems/arcade/elemental.ts` (Ember/Gale/Stoneskin cost + lock), `systems/arcade/bench-heal.ts` (Heal cost, checked
  before `startSupport`). Test `magic-spells.test.ts`: spend, refusal keeps the press and the support pool untouched,
  flag-off path identical to today (events and cooldowns).
- M4 Freeze: `elemental.ts` (water + magic -> `castFreeze`), new `systems/arcade/spell-freeze.ts` (target
  `controlledId(world, 1 - team)`; write `rootUntil` exactly as `snagHit`, `snagHit` in snag.ts, and emit the same root event;
  do not edit snag.ts), data rows in `arcade-magic.ts`. Tests: 40-tick root, refused into immunity / invulnerable /
  dashing / out of range with nothing spent, Cleanse ends it, no Snag chain, flag off keeps the water Cleanse.
- M5 Remove: `elemental.ts` (void + magic -> `castRemove`; void cooldown 0 must no longer return early when magic is
  on), new `systems/arcade/spell-remove.ts` (scan foe entries in index order, strict `<` Manhattan), a one-entry
  remove helper exported from `systems/arcade/trap.ts` only if no existing one fits (`douseTraps` is box-based,
  `clearTraps` clears all). Tests: nearest foe entry, tie to lowest index, own traps kept, refusal without target.
- M7 read facades (hash-neutral): new `src/core/sim/magic-read.ts` (built), `src/core/sim/view.ts`
  (`RenderArcade.magic: [number, number]`, about 3 lines), `src/core/agents/observation.ts` (fold ticks-to-afford into
  `cleanseIn`, `elemIn` and the support readiness under the flag, about 2 lines). Tests: view values, observation
  unchanged with the flag off. Can run any time after M2b.
- M7b AI casts: the scripted-AI elemental rule (`git grep -n "elemIn" src/core/agents`, at most 2 files): water casts
  Freeze when the foe is in range and not root-immune, void casts Remove with a foe trap in range. After M5 and M7.
- M9 golden: `tools/gen/arcade-magic.ts` (built with `tools/gen/arcade-script.ts`, flags rulesetArcade +
  withMagic), `tests/fixtures/replays/arcade-magic.replay.json`, its cross-browser list entry and an
  events-fire assertion (spend, short refusal, regen to full, round reset, partner Cleanse, Heal, Freeze, Remove).
  Stated reason: new golden for the magic flag. After M7b.

Presentation and go-live:

- M6b HUD wiring (sim: no): `src/game/hud/action-bar.ts` (dim + "Needs N orbs" note, reuse the refusal line path of
  `hud/action-bar-view.ts`), src/game/hud/magic-orbs-view.ts (built: pooled Graphics + Text in the Hud scene, one
  listener, removed with the scene), its mount line in the existing round-view or Hud mount. After M7 and M6a.
  a11y-ux-reviewer pass.
- M8 help words (sim: no): `src/ui/screens/guide-data.ts`, `help-controls.ts` (+ dom test): "Spells cost magic orbs.
  Orbs refill slowly during a fight." plus Freeze and Remove lines. Lands with M11 so Help never shows a dark feature.
- M10 measure (read-only runs, ideas/done note): withMagic on vs off, 1v1 and 2v2 64-seed, per-hero pp; GO bar above.
- M11 go-live (sim slot, SIM_VERSION 167): `arcadeSetup` in `src/game/app/arcade-setup.ts`, `demoMatch` in `src/game/scenes/arena-logic.ts`
  (and any other `rulesetArcade: true` site in src/game, for example online), `tools/sim/run-match-sim.ts` and
  `tools/gen/record-golden.ts` flag sets, `src/core/version.ts`; one line each, so it is the one slice over 3 files
  (or split launchers / tools and merge back to back). `balance:record`, `golden:record`, e2e of touched specs through
  the router, real-game screenshot of the orbs and a Freeze. After M10 GO, M6b, M8, M9.
- M12 docs (sim: no): FUN-DESIGN new section "Magic", ARCHITECTURE tick pipeline line. Any time after M5.

Order: now M1, M6a, M10a in parallel; then M2a -> M2b -> M3 -> M4 -> M5 (sim slot), M7 anywhere after M2b, then
M7b -> M9; M6b after M7; M10 after M7b; M8 + M11 last. Ideas: file M2a..M12 as slices of this idea (or child ideas)
with priority medium.

## Risks

1. Balance: a shared team pool replaces per-character 25-35 s elemental cooldowns, so buff uptime and 2v2 totals
   move; every number is data in one table, measured before go-live.
2. Water loses its duplicate elemental Cleanse (keeps the common one); the AI water rule must switch (M7b) or water AI
   wastes presses.
3. Order bugs: magic must be checked before `startSupport`, `usePress` and the lock stamp, or a refused cast burns
   the support pool or the press (M3 tests pin it).
4. Golden churn at M2a: prove inputs and event logs unchanged, only hashes; land in a pushed night.
5. Big files: view.ts and observation.ts are over 500 lines; keep net growth tiny or split first.
6. Shared files: only `src/core/index.ts` (M1, if the HUD imports constants); REPO-MAP needs no entry (docs-orphans
   checks docs/*.md only).
7. Freeze stacking: it must share Snag's root immunity, or Snag + Freeze + Kelp Lash chain a hero.
8. Tester cheat for screenshots (fill orbs, like `arcadeMeter` in `src/core/tester/cheats.ts`) is optional, M11.
