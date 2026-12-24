---
status: done
added: 2026-11-13
priority: medium
---

# Rethink the action bar: common slots plus a per-hero kit with a signature trap or minion (HIGH PRIORITY, TONS of work)

Owner request (2026-11-13): "your action bars still need rethinking ... like common guard, cleanse, common elemental, change weather animation. Maybe trap should be an ability like 1 and 2 ... and 3 should be a trap or minion and the 3 slot should be a new ability and you have to do TONS of work to create new abilities and add them to the hero ... so if 12 heroes, then 12 traps/or minion."

## Shape
- **Common slots (same for every hero, same hotkeys, one shared cooldown renderer):** Guard, Cleanse (see [elemental-cleanse](../done/elemental-cleanse.md), 10 s), the element's common elemental ability, and Change Weather (with its animation).
- **Hero slots 1 and 2:** the hero's two signature abilities (as today).
- **Hero slot 3:** a signature **trap or minion**, unique per hero: 12 heroes = 12 new traps/minions (water curomo/ishimi/morblass, air cyclonius/echo/wispera, fire fiara/lavax/sindarosa, earth pax/rokcore/treenoc). Trap becomes a normal ability slot instead of a separate global mechanic ([bomb-traps](../done/bomb-traps.md), [summon-temporary-minions](../done/summon-temporary-minions.md)).
- Possibly a further new ability slot per hero; design each as elemental, grim, not humanoid.

## Work packages (one at a time on sim; each re-records goldens/baselines with a stated reason, SIM_VERSION bump)
1. Design doc: per-hero table (name, trap or minion, cost, cooldown, counterplay), common-slot layout and hotkey map. View-only prototype of the new bar first.
2. Sim: slot model (common vs hero slots), then Guard/Cleanse/Elemental/Weather as common slots.
3. Sim + view + audio per hero: 12 signature traps/minions, 3-4 heroes per batch (one element family at a time), each with animation and sound, AI usage, ability-usage coverage test.
4. Guide screen, Help, Tour ability info (trap line: done 2026-12-12, hero select and Tour pick panel show the element's Trap on key 3; signature trap names: done 2026-12-12, heroProfile takes a live signature trap's name and effect, Fiara reads Ember Flutter), balance pass. Saved custom key bindings migration: done 2026-12-12 (`_v` marker, `migrateBindings` in bindings.ts). One-time "number keys moved" note on Help for migrated or returning players: done 2026-12-12 (keys-moved-note.ts, flag `tte.keysMovedNote`); unused `_arcade` param removed from actionKeyLabel. Guide ability cards: done 2026-12-12 (guide-data `keyOf` leads with `actionKeyLabel`, so Trap reads "3 / Z" like the bar; Guide trap variants already use live SIGNATURE_TRAP_TEXT names). Done 2026-12-12 (f5e2f8c3a, [hero-info-keys-from-bindings](../done/hero-info-keys-from-bindings.md)); P2 half: [hero-info-p2-keys-pin](../done/hero-info-p2-keys-pin.md).
   - 2026-12-12: the screen-reader announcer names a live signature trap like the bar (Fiara's Ember Flutter placement carries the Fire Bomb kind, so the kind word said "Fire Bomb"); `announcementsFor` takes a `heroIdOf` and uses `signatureTrapName`. Tested in src/game/a11y/a11y.test.ts. The in-world trap-marker label (`TRAP_WORDS`) is unchanged.
   - 2026-12-12: hotkey defaults remapped in `DEFAULT_BINDINGS` (Trap 3, Weather 4, Super 5, Guard 6, Dash 7, Charge 8, Tag 9, Tag 2 0; letters, Minus and Equal unchanged; Tag 3 on Backslash so no default is shared); Help table, tests and e2e key presses updated.

## Status note (2026-11-13)
WP1 done: design doc [docs/design/action-bar-kits.md](../../docs/design/action-bar-kits.md) (12-hero table, common slots, hotkey map) and a view-only grouped bar behind `?ff=barGroups` (dev/test only; `src/game/hud/bar-groups.ts`). WP2 to WP4 still open.

## Owner decision on hotkeys (2026-11-13)
Hero slots are 1, 2, 3 (3 = signature trap/minion). Then Weather, Super (special), Guard, Dash, Charge, with Tag at the end of the number row (9, 0; or 6, 7: owner was loose). See the hotkey table in docs/design/action-bar-kits.md. Work package: rebind defaults with a one-time migration, after Cleanse sim merges.

## Owner idea (2026-11-13): Charge and Dash as abilities
"maybe charge, dash should be an ability": make Charge and Dash per-hero abilities (element-flavoured movement: water slide, air blink, fire rush, earth rumble) instead of fixed boxes. Undecided; see the open-idea note in docs/design/action-bar-kits.md.
Owner follow-up: Charge and Dash must be useful for melee (gap-close into a hit, combo extender, dodge into counter, charge with contact armour/knockback); give each a melee use case and a usage check. See docs/design/action-bar-kits.md.

## Status note (2026-11-13, signature traps)
Design table with durations and sim hooks: [docs/design/signature-traps.md](../../docs/design/signature-traps.md). Per-hero follow-ups: `signature-slot3-<hero>.md` in this folder (12 files). The four existing trap kinds have distinct animated visuals (`src/game/fx/trap-paint.ts`).

## Progress (charge/dash)
- 2026-11-13: first slice landed (SIM_VERSION 50): Charge is armoured with a medium arrival hit, and a Dash through a melee swing refunds the Dash. Per-hero kits, traps and minions are still open.

## Progress (kit-named bar, presentation slice)
- 2026-11-14: Arcade bar boxes now carry kit words (view only, no sim change): each hero's two ability boxes show the ability's own short name with whole seconds left while cooling (`Ice Shock`, `Shards 3s`), the Trap box shows the trap its element really plants (Bomb, Puddle, Spike, Gust, with 0/2 count and cooldown seconds) in that element's edge colour, and tooltips use the full names and per-trap lines. `src/game/hud/kit-names.ts` (+ test); headless screenshots via `tests/e2e/action-bar-kits-shot.spec.ts` (`SHOT_DIR`). Still open: the 12 unique slot-3 traps and minions (sim), common-slot model, hotkey rebind, Guide/Help text.

## Progress (signature trap labels)
- 2026-12-10: `signatureTrapName(hero, flags)` in `src/game/hud/kit-names.ts` names the four dark slot-3 traps when their flag is on (all off today). See [kit-names-signature-trap-labels](../done/kit-names-signature-trap-labels.md). 2026-12-10: the Trap box label and tooltip now use it (`buildSlots` / `slotTip`, injected flags in tests; Bloat Slime and Rime Urchin owners added), but `arcadeBarOf` cannot set `ArcadeBar.hero` until the view exposes a hero id. See [signature-trap-label-wire](../done/signature-trap-label-wire.md).

## Progress (hero id for trap labels)
- 2026-12-10: `RenderArcade.heroId` feeds `ArcadeBar.hero`, so flagged signature traps (Rime Urchin, Bloat Slime, ...) label the slot-3 Trap box; see [action-bar-hero-kit-labels](../done/action-bar-hero-kit-labels.md).

## Slices left (2026-12-15, builder scan)
No small non-sim, non-art slice remains; nothing forced. Open slices:
- WP2 common-slot model (Guard/Cleanse/Elemental/Weather as common slots): sim yes, art no, size L (src/core, goldens, SIM_VERSION).
- WP3 12 signature traps/minions (the `signature-slot3-<hero>.md` files, 5 still in brainstorm: cyclonius, echo, lavax, rokcore, treenoc): sim yes, art/audio yes, size M each.
- Charge and Dash as per-hero abilities with melee use cases and usage check: sim yes, size L, undecided.
- WP4 balance pass: sim yes (balance:record).
- Flipping the off-by-default signature sim flags (Stone Husk, Gnarlroot, ...): sim-coupled; the Help view flags are `REAL_SIGNATURE_FLAGS` (src/ui/screens/signature-traps.ts), which follow the sim flags.

## Progress (charge/dash melee use cases)
- 2026-12-15: docs/design/action-bar-kits.md section 7 holds the per-element Charge/Dash melee use-case table (gap-close, combo extender, dodge into counter, armour or knockback), grounded in today's sim; `tests/repo/action-bar-charge-dash-doc.test.ts` pins the hero rows to `HERO_STYLE` and the numbers to `arcade.ts`. Still open: the usage check (sim data) and any per-hero Charge/Dash abilities (sim).

## Progress (WP1 consolidated design doc)
- 2026-12-17: WP1 restated as one sliced build order in [docs/design/action-bar-hero-kits.md](../../docs/design/action-bar-hero-kits.md) (common-slot layout and hotkeys, 12-hero table with live or dark status, slices S1 to S9 with files and sim impact). Docs only; each later slice is briefed from that doc one at a time.

## Progress (S3a slot table)
- 2026-12-23: S3a slot table built dark (arcade-slot-table-dark-1223): `src/core/data/arcade-slots.ts`, unread, parity-tested against `groupOf`.

## Progress (S5 grouped bar default)
- 2026-12-23: S5 (bar-groups-default-s5-1223): the grouped HERO / COMMON / TEAM bar is now the default Arcade bar; the flat row, `wantsGroupedBar` and the `?ff=barGroups` flag are retired (ActionBarView calls `groupSlots` directly; P2 mirror strip unchanged).
## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)
- Stale: "Slices left (2026-12-15)" says 5 `signature-slot3-*` files remain (cyclonius, echo, lavax, rokcore, treenoc). On main only `signature-slot3-rokcore.md` is still in brainstorm; echo (da45d74df, Resonance Chime live) and treenoc (d87fb214a, Gnarlroot live) are live, cyclonius and lavax are in ideas/done (`signature-slot3-cyclonius.md`, `signature-slot3-lavax.md`).
- Done since: S3a slot table built dark (arcade-slot-table-dark-1223, `src/core/data/arcade-slots.ts`); the bar groups read it (9c83dfc63, bar-groups-read-slot-table-1223).
- Real next slice: WP2/S3b, make the sim read the slot table (common Guard/Cleanse/Elemental/Weather slots; sim yes, SIM_VERSION bump, goldens), per docs/design/action-bar-hero-kits.md. Per-hero slot 3: only rokcore's flag flip is left (see signature-slot3-rokcore.md). Charge/Dash per-hero abilities and the WP4 balance pass stay open and undecided.

## Outcome

Closed 2026-12-24. This replaces the "still open", "slices left" and "real next slice" notes above. Slice numbers are those of [docs/design/action-bar-hero-kits.md](../../docs/design/action-bar-hero-kits.md) section 4.

Shipped:
- The grouped HERO / COMMON / TEAM bar is the default (S5, `src/game/hud/bar-groups.ts`); its group order and grouping come from `src/core/data/arcade-slots.ts` (the bar half of S3).
- The hotkey remap with its one-time migration, and the common Cleanse.
- 11 of the 12 signature slot-3 abilities are live (S1): Brine Leech, Bloat Slime, Rime Urchin, Dust Devil, Resonance Chime, Ember Flutter, Lava Crack, Ashen Maw, Grave Tusks, Stone Husk, Gnarlroot. Each go-live had its own balance measurement.
- The Weather box sits in the common group with its own icon (S6; no separate animation polish pass was made).
- Guide, Help and hero info lines for the common slots and the live signature abilities (S7).
- A test that each of the 11 live heroes' AI plants its own thing (S8, `src/core/agents/scripted-ai/arcade-kit-usage.test.ts`).
- The first melee slice of Charge and Dash (SIM_VERSION 50).

Not built, tracked elsewhere:
- S2, Mote Swarm (the twelfth signature ability): built but switched off (`MINIONS_ENABLED = false`). Its go-live is tracked by [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md).

Declined:
- S3, the sim half (the sim reading `arcade-slots.ts`): a refactor players would never see. The table has only kind, group and hero slots, with no command bit, cooldown or gate, so it could replace nothing the sim hardcodes, and the per-ability gates differ on purpose (Cleanse works while silenced, Elemental does not; Weather also needs charge).
- S4, Undertow as water's elemental: with magic (the orbs) on, water's elemental is Freeze (`src/core/sim/systems/arcade/elemental.ts`), which fills that gap. Magic is still switched off, so until it goes live water's elemental stays its own self-cleanse.
- S9, one balance pass over all 12: each go-live has its own measurement.
- S10, per-hero Charge and Dash: never decided, and the usage check and balance work it needs do not fit before the project wraps up on 31 December 2026.
- A further ability slot per hero (the "possibly" line under Shape): never decided, not built.
