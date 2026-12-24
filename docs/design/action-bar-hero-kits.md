# Action bar and hero kits: slot layout, per-hero table and sliced build order (WP1)

Status: design, written 2026-12-17 against SIM_VERSION 166. It was the brief source for
[ideas/done/action-bar-rethink-hero-kits.md](../../ideas/done/action-bar-rethink-hero-kits.md), closed 2026-12-24; section 4 says what became of
each slice. It restates and updates
[action-bar-kits.md](action-bar-kits.md) (bar model, hotkeys, Charge/Dash use cases) and [signature-traps.md](signature-traps.md)
(durations and sim hooks), and does not replace them: when a number differs, the sim data (`src/core/data/arcade-traps.ts`,
`arcade-minions.ts`) wins. Related done ideas: [bomb-traps](../../ideas/done/bomb-traps.md),
[summon-temporary-minions](../../ideas/done/summon-temporary-minions.md), [elemental-cleanse](../../ideas/done/elemental-cleanse.md).
Player-facing words never include Classic, Arcade, ruleset or Capture; the third slot shows the hero's own thing name.

## 1. Where things stand

- Landed: common Cleanse (`Cmd.cleanse`, SIM_VERSION 47, `systems/arcade/cleanse.ts`, 10 s cooldown), the grouped view-only bar (default since S5; flag
  `?ff=barGroups` retired), the hotkey remap and one-time migration, kit-named boxes (`kit-names.ts`), Help/Guide/Tour trap lines.
- Live signature slot 3 (flag on), 11 of 12: Ember Flutter (fiara), Bloat Slime (ishimi), Grave Tusks (pax), Ashen Maw (sindarosa), Rime Urchin
  (morblass), Brine Leech (curomo), Lava Crack (lavax, `LAVA_CRACK_ENABLED`), Dust Devil (cyclonius), Gnarlroot (treenoc, SIM_VERSION 175),
  Resonance Chime (echo, SIM_VERSION 176), Stone Husk (rokcore, SIM_VERSION 177).
- Dark (flag off): Mote Swarm (wispera). Its rules and look are built; it has no player-facing words yet. It sits on the generic minion
  foundation (`TrapKind.minion`, `MINIONS_ENABLED = false`).
- Declined at the close (section 4): the sim reading the slot table, a new water elemental, per-hero Charge/Dash, and one balance pass over the
  whole kit.

## 2. Common-slot layout and hotkey map

Same for all 12 heroes: same key, same icon family, drawn by the one shared cooldown renderer (`cooldownLook` +
`ActionBarView.drawCooldown`; `tests/repo/one-cooldown-renderer.test.ts` pins it). Groups on the bar, left to right: HERO, COMMON, TEAM.

| Group | Slot | Default key (letter alias) | Behaviour |
| --- | --- | --- | --- |
| HERO | Ability 1 | 1 | the hero's first signature ability |
| HERO | Ability 2 | 2 | the hero's second signature ability |
| HERO | Slot 3 (trap or minion) | 3 (Z) | the hero's signature thing, section 3 |
| COMMON | Weather | 4 (R) | change weather, with its sky animation; charge meter `WEATHER_CHARGE_FULL` |
| COMMON | Guard | 6 (Q) | hold; meter 0..1000; chip 25% on block |
| COMMON | Cleanse | `=` | ends root, slow, burn and freeze of the caster's element family; 500 ticks for every element; per-element animation (`cleanse-fx.ts`) |
| COMMON | Elemental | `-` (V) | Ember (fire), Stoneskin (earth), Gale (air); water's is its own self-cleanse (1250 tick cooldown), and Freeze once magic (the orbs) is on (S4) |
| TEAM | Super | 5 (X) | unchanged |
| TEAM | Dash | 7 (E) | unchanged (the same for every hero, S10) |
| TEAM | Charge | 8 (H) | melee heroes only |
| TEAM | Tag, Tag 2 | 9, 0 | Tag 3 (Classic only) on Backslash |
| TEAM | Snag | C | unchanged |

Weather sits on 4 and is the only common slot on the number row besides Guard; this matches `DEFAULT_BINDINGS` in
`src/game/platform/input/bindings.ts`. Any change to the table above is a `migrateBindings` change with a one-time Help note
(`keys-moved-note.ts`).

## 3. Per-hero kit table (slot 3)

All things are elemental, grim, desaturated and non-humanoid (beasts, growths, vents, cairns, never people). Ticks are 50 Hz
(500 = 10 s). "Cost" is the cooldown plus the team cap (there is no mana), plus a hit-point tithe for minions (never below 1 hp).
Cyclonius and the other air heroes get no lightning: air things are wind, grit, chimes and motes. Numbers are live sim values for
the live rows and first guesses (balance pass, S9) for dark rows.

| Hero | Element | Thing | Kind | Cost (cooldown, cap, tithe) | Counterplay | Status |
| --- | --- | --- | --- | --- | --- | --- |
| curomo | water | Brine Leech: eel-leech chases the foe, latches 150 ticks, slow 30%, 1 hp per 10 ticks | minion | 600, 1, 5 hp | Cleanse or Dash breaks the latch, any hit kills it, fire evaporates it, Guard | live |
| ishimi | water | Bloat Slime: sac bursts on touch, foe slowed 50% for 120 ticks, floor sticky 60 ticks | trap | 500, 2, none | Dash through, Cleanse, burn the sac early | live |
| morblass | water | Rime Urchin: frozen mine, 12 damage, 36 tick plain hit-stun | trap | 550, 2, none | Guard stops the stun, fire douses it at once; Cleanse does not end hit-stun | live |
| cyclonius | air | Dust Devil: grit whirl drifts at the foe, light shove every 40 ticks, no damage, 200 ticks | minion | 650, 1, 4 hp | Guard, Dash sideways, 10 hp of damage kills it | live (`DUST_DEVIL_ENABLED`) |
| echo | air | Resonance Chime: rings (9), then rings again 50 ticks later in a 1.5x radius (9) | trap | 800, 2, none | leave within the ripple window, Guard the second ring | live (`RESONANCE_CHIME_ENABLED`, SIM_VERSION 176) |
| wispera | air | Mote Swarm: gnat-lights home on the foe for 150 ticks; a touch every 14 ticks moves 1 hp to wispera (at most 10), no hit or stun | minion | 650, 1, 4 hp | Cleanse disperses it, 10 damage kills it, Dash does not shake it | dark (`MINIONS_ENABLED`) |
| fiara | fire | Ember Flutter (Ember Moth): moth chases and bursts for 20 in 56 px | minion | 500, 2, 5 hp | any hit pops it for half, water douses, Guard | live |
| lavax | fire | Lava Crack (Magma Vent): crack arms 30 ticks, erupts 22 in 112 px, lava pool 100 ticks | trap | 600, 1, none | Dash out, water or ice hardens it, Guard | live (`LAVA_CRACK_ENABLED`) |
| sindarosa | fire | Ashen Maw: bite 18 damage, root 60 ticks, burning | trap | 550, 2, none | Cleanse removes the root, water douses, Dash before it closes | live |
| pax | earth | Grave Tusks: 20 damage, stun clamped to the 60 tick combo cap | trap | 700, 1, none | Guard turns it to a stumble, Dash, soil heaves while arming | live |
| rokcore | earth | Stone Husk: rock-crab blocks shots for 300 ticks, shell 40, no attack | minion | 650, 1, 6 hp | go around it, 40 damage breaks it, Charge shoves it | live (`STONE_SHELL_ENABLED`, SIM_VERSION 177) |
| treenoc | earth | Gnarlroot: rooted sapling whips within 140 px (8 every 50 ticks), roots a lingerer, 300 ticks | minion | 700, 2, 5 hp | fire burns it in 40 ticks, keep range, Cleanse frees the root | live (`GNARLROOT_ENABLED`, SIM_VERSION 175) |

Rule for all rows: at most 2 live things per team, a visible countdown ring (`trap-life-pips.ts`), the thing dies on its owner's KO,
no `Math.random` (the seeded stream picks any random choice), and each thing needs a cast, idle, trigger and death animation, a
reduced-motion static pose and one Web Audio synth cue (cast, trigger).

## 4. Sliced build order

What became of each slice when the idea closed (2026-12-24) is in the Status column. `Sim impact` says what the sim would do: any slice that
changes sim data bumps `SIM_VERSION` (`src/core/version.ts`, newest note on top), re-records only the goldens and baselines it moves
(`pnpm golden:record`, `pnpm balance:record`, with the reason in the commit) and needs `gate:commit` in the worktree (risk row). Files are the
starting set that was planned.

| Slice | Goal | Files | Sim impact | Status (2026-12-24) |
| --- | --- | --- | --- | --- |
| S1 | Flip the dark flags that already have sim and tests, one element family per brief: Lava Crack (fire), Gnarlroot and Stone Husk (earth), Dust Devil and Resonance Chime (air). Each also needs its AI rule on, a painter and a cue | `src/core/data/arcade-traps.ts`, `src/core/data/arcade-minions.ts`, `src/core/agents/scripted-ai/arcade-ai.ts`, `src/game/fx/trap-paint.ts`, `src/game/audio/arcade-cue-table.ts`, `src/game/hud/kit-names.ts`, `src/ui/screens/signature-traps.ts` (`REAL_SIGNATURE_FLAGS`) | yes: SIM_VERSION bump, arcade goldens and balance baselines re-recorded | Shipped: the five named here are live; with the other go-lives that makes 11 of 12 |
| S2 | Mote Swarm for wispera: the rules (minion row, `steal`, Cleanse) are built dark; left are the look (drawn orbit), the words, a balance measure and the flip with a usage check | `src/core/data/arcade-minions.ts`, `src/core/sim/systems/arcade/trap-minion.ts`, `src/core/sim/systems/arcade/cleanse.ts`, `src/game/fx/trap-paint.ts` | yes at the flip: SIM_VERSION bump, goldens | Built, switched off; go-live tracked by [archon-adept-minion-foundation](../../ideas/brainstorm/archon-adept-minion-foundation.md) |
| S3 | Sim slot model: declare Guard, Cleanse, Elemental, Weather as common slots and the hero slots 1 to 3 in one data table, read by input, AI and the bar; no behaviour change | `src/core/data/arcade-slots.ts` (S3a, the table; S3b: `bar-groups.ts` reads it via the core index; input.ts and action-bar.ts do not read it), `src/core/sim/systems/arcade/input.ts`, `src/game/hud/action-bar.ts`, `src/game/hud/bar-groups.ts` | yes if the entity block changes (SIM_VERSION bump); aim for a no-hash-change refactor first | Bar half shipped (`bar-groups.ts` reads the table). Sim half declined: players would never see it; the table has only kind, group and hero slots (no command bit, cooldown or gate); the per-ability gates differ on purpose (Cleanse works while silenced, Elemental does not; Weather also needs charge) |
| S4 | Water common elemental (Undertow) now that Cleanse is common; element rows for the other three stay | `src/core/data/arcade.ts`, `src/core/sim/systems/arcade/elemental.ts` (+ test), `kit-names.ts`, Guide data | yes: SIM_VERSION bump, goldens, balance | Declined: with magic (the orbs) on, water's elemental is Freeze (`elemental.ts`), which fills the gap. Magic is still switched off |
| S5 | Promote `?ff=barGroups` to the default bar and retire the flat row; keep the shared cooldown renderer | `src/game/hud/bar-groups.ts`, `action-bar-view.ts` | none (view only) | Shipped |
| S6 | Weather as a common slot with its own cast animation polish and slot icon | `src/game/fx/weather-view.ts`, `src/game/hud/action-bar-slot-art.ts` | none | Weather is in the common group with its own icon; no separate polish pass was made |
| S7 | Guide, Help and Tour: common-slot cards, remove any leftover global Trap wording, per-hero kit cards for all 12 | `src/ui/screens/guide-data.ts`, `src/ui/screens/signature-traps.ts`, Help screen, `tests/repo` pins | none | Shipped: lines for the common slots and the live signature abilities |
| S8 | Ability-usage coverage test: every hero casts its slot 3 at least once in a scripted match and the AI uses each flagged thing | `src/core/agents/scripted-ai/*.test.ts` (new `arcade-kit-usage.test.ts`) | none (tests only) | Shipped for the 11 live heroes; wispera is skipped while dark |
| S9 | Balance pass over all 12 things (cooldown, cap, tithe, damage), then re-record | `src/core/data/arcade-traps.ts`, `arcade-minions.ts`, `tests/fixtures` baselines | yes: SIM_VERSION bump, `balance:record` with reason | Declined: each go-live had its own balance measurement |
| S10 | Per-hero Charge and Dash with melee use cases and a usage check (undecided, section 5) | `src/core/data/arcade.ts`, `hero-style.ts`, `systems/arcade/charge.ts`, `dash.ts` | yes: SIM_VERSION bump, goldens, balance | Declined: never decided, and its usage check and balance work do not fit before the wrap-up on 31 December 2026 |

## 5. Closed items

- Charge and Dash as per-hero abilities (owner idea 2026-11-13, slice S10): declined. The melee use cases stay in
  [action-bar-kits.md](action-bar-kits.md) section 7; the usage check the slice waited for (count Dash and Charge starts that precede a
  confirmed hit within 20 ticks in `pnpm sim:match --tournament --json`) was not built.
- Undertow as water's elemental (S4): declined, see the table above.
