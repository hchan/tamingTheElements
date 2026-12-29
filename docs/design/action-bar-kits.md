# Action bar rethink and hero kits (design, WP1)

Status: design plus a view-only prototype. Parts have since landed in `src/core`: the trap-kit life constants
(`LEECH_LIFE_TICKS`, `TUSK_LIFE_TICKS`, `MAW_LIFE_TICKS` in `data/arcade-traps.ts`) and several dark-flag kit items
([dark-flags.md](dark-flags.md)); the rest is still design. Source idea:
[ideas/done/action-bar-rethink-hero-kits.md](../../ideas/done/action-bar-rethink-hero-kits.md). Related ideas:
[bomb-traps](../../ideas/done/bomb-traps.md), [summon-temporary-minions](../../ideas/done/summon-temporary-minions.md),
[elemental-cleanse](../../ideas/done/elemental-cleanse.md). Game code names (Arcade ruleset, `Cmd.trap`) never reach players;
the player-facing word for the third slot is the hero's own thing name below.

## 1. What exists today (read from `src/core/data`, `src/game/hud/action-bar.ts`)

- Hero slots (`characters.ts`, two abilities each): curomo ice-shock / shards-of-ice, ishimi circus-of-slime / slime-blast, morblass
  ice-blast / icicles, cyclonius tornado / wind-cone, echo fade / hurricane, wispera sonar-blast / steal-health, fiara fire-heal /
  fireball, lavax crimson-fire / fire-dance, sindarosa fire-blast / translucent-flame, pax adrenaline / ground-shock, rokcore
  rock-armour / rock-pellet, treenoc entangling-vines / strangling-branches.
- Arcade bar boxes today, one flat row in this order: ability 1, ability 2, (Snag), Tag, Tag, Charge (melee only), Weather, Dash, Guard,
  Super, Trap, Element. Keys (`bindings.ts`): 1 and 2 abilities, 3 / 4 Tag, 5 Charge, 6 Weather, 7 Dash, 8 Guard, 9 Super, 0 Trap, `-`
  elemental, plus letters C Snag, H Charge, R Weather, E Dash, Q Guard, X Super, Z Trap, V elemental.
- The Trap is one global mechanic per element (`arcade.ts` `TrapKind`: Fire Bomb, Puddle, Spike, Gust; plant 72 px ahead, arm 30 ticks,
  life 120-250 ticks, cooldown 500 ticks, team cap 2, minimum gap 64 px). The elemental ability is per element (Ember, Cleanse (water,
  ends roots and slows), Stoneskin, Gale; 25 s to 35 s cooldown). There is no minion entity yet.
- One cooldown renderer already exists (`cooldownLook` + `ActionBarView.drawCooldown`): clockwise shade, bone ready flash, static shade
  under reduced motion. Every new slot must go through it.

## 2. Bar model

Four common slots, identical for every hero (same key, same icon family, same renderer), then the hero's three:

| Group | Slot | Notes |
| --- | --- | --- |
| COMMON | Guard | as today (hold; meter 0..1000) |
| COMMON | Cleanse | new, 10 s (500 ticks) for all four elements, per [elemental-cleanse](../../ideas/done/elemental-cleanse.md); water drop, fire burn-off, earth shell break, air gust |
| COMMON | Elemental | the element's own ability (Ember, Stoneskin, Gale; water's Cleanse is then the common Cleanse, so water gets a new common elemental, proposed: Undertow, a short pull toward the caster, same 1250 tick cooldown) |
| COMMON | Weather | change weather with its animation (today a charge meter, `WEATHER_CHARGE_FULL`) |
| HERO | 1, 2 | the two signature abilities, unchanged |
| HERO | 3 | the signature trap or minion (section 4), replacing the global Trap |
| TEAM | Tag, Snag, Charge, Dash, Super | unchanged boxes, kept apart so the common and hero groups read at a glance |

### Hotkey map (OWNER DECISION 2026-11-13, replaces the earlier "keep every key" recommendation)

Owner: hero slot 3 is literally key 3; Tag moves to the end of the number row; "traps, changing weather, special should go before that", "everything down". The exact Tag keys were left loose ("9, 0, maybe 6, 7, you get the idea"); the table below puts Tag at 9 and 0 and is a one-line change if the owner prefers 6 and 7.

| Key | Slot |
| --- | --- |
| 1, 2 | hero ability 1, 2 |
| 3 | hero slot 3 (signature trap or minion; the old Trap key 0 moves here) |
| 4 | Weather |
| 5 | Super (special) |
| 6 | Guard |
| 7 | Dash |
| 8 | Charge (melee only) |
| 9, 0 | Tag |
| `-` | common elemental |
| `=` | Cleanse |

**Implemented 2026-12-12:** these are the `DEFAULT_BINDINGS` in `src/game/platform/input/bindings.ts` (Tag 3, a Classic-only fourth hero, takes Backslash so no two defaults share a key; saved custom bindings migrate once via `migrateBindings` in `bindings.ts`, commit 660949a82). Letter aliases follow the slot, not the digit. Stored custom bindings are kept.

## 3. Constraints for every trap and minion

- Elemental, non-humanoid, grim and desaturated (see art memory): beasts, growths, vents, cairns, never people.
- Sim: one new entity kind `minion` (owner, expiry tick, hp, Int32Array only) for the minions; traps reuse the trap entities. Cooldown
  500 to 700 ticks, team cap 1 to 2, never more than 2 live things per team. No `Math.random`; any choice uses the seeded stream.
- Counterplay always available: Guard blocks the hit (chip 25%), Dash escapes a trap radius, the new Cleanse removes root, slow, burn
  and freeze, fire burns plant and web things (`TrapReason.doused` generalised to `burned`), and every thing has a visible countdown
  ring and dies on the owner's KO.
- Each needs an animation (cast, idle, trigger, death, reduced-motion static variant) and one Web Audio synth sound (cast, trigger).
- "Cost": there is no mana, so cost is the cooldown plus the cap, plus an HP tithe for minions (the summoner pays, so spamming is
  risky). Numbers are first guesses for the balance pass (WP 4).

## 4. Per-hero signature (slot 3)

Ticks are 50 Hz game ticks (500 ticks = 10 s). Base damage numbers are before the race damage multiplier and element chart.

### Water

| Hero | Name | Kind | Behaviour | Cost, cooldown, cap | Counterplay | Animation | Sound |
| --- | --- | --- | --- | --- | --- | --- | --- |
| curomo | Brine Leech | minion | A pale eel-like leech crawls at 70% hero speed to the foe, latches for 150 ticks: slow 30% and 1 hp per 10 ticks; dies after 250 ticks or 12 hp | 5 hp tithe, 600 ticks, 1 | Cleanse or Dash breaks the latch; any hit kills it; fire evaporates it | Rises from a puddle, ripples, coils on the foe, collapses to brine | Wet slap, low gurgle loop |
| ishimi | Bloat Slime | trap | A slime sac swells during arming (30 ticks), bursts on touch into 3 globs: foe is slowed 50% for 120 ticks and the arena floor stays sticky 60 ticks (extends the Puddle) | none, 500 ticks, 2 | Dash through, Cleanse, burning the sac early (burns for no damage) | Sac pulses larger, pops with a splat, gloop decal | Squelch, wet pop |
| morblass | Rime Urchin | trap | Frozen urchin mine, spikes extend on arming; touch stuns for 36 ticks (plain hit-stun) and 12 damage; one hit | none, 550 ticks, 2 | Guard blocks the stun (Cleanse does not end hit-stun), fire melts it in 20 ticks | Frost crystals grow, shatter into shards | Ice crackle, glassy ting |

### Air

| Hero | Name | Kind | Behaviour | Cost, cooldown, cap | Counterplay | Animation | Sound |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cyclonius | Dust Devil | minion | A small whirl of grit drifts at the foe on a slight curve for 200 ticks, shoving (light knockback every 40 ticks, no damage); pushes foes toward walls and traps | 4 hp tithe, 650 ticks, 1 | Guard, Dash sideways, killed by 10 hp of damage | Spinning grit column with debris, thins out at the end | Rising hiss, dry rattle |
| echo | Resonance Chime | trap | A hanging bone chime pulse: when stepped near it rings, damages 14, then rings again 50 ticks later (14 more) in a bigger radius; the second ring is telegraphed by a visible ripple | none, 500 ticks, 2 | Leave the radius within the ripple window; Guard on the second ring | Hollow chime sways, concentric ripples | Two detuned tones, the second lower |
| wispera | Mote Swarm | minion | A cloud of pale gnat-lights homes on the foe for 150 ticks; a touch every 14 ticks moves 1 hp to wispera (the steal-health theme, at most 10 hp), with no hit or stun and never taking the foe below 1 | 4 hp tithe, 650 ticks, 1 | Cleanse disperses it; 10 damage (shots, swings, Charge, other supers) kills it; a Tidal Wave and the Ember Flutter burst damage it too; every other trap but a Fire Bomb or Lava Crack blast passes over it; Dash does not shake it | Tiny motes converge, flicker, scatter | High thin buzz that detunes |

### Fire

| Hero | Name | Kind | Behaviour | Cost, cooldown, cap | Counterplay | Animation | Sound |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fiara | Ember Moth | minion | A glowing moth flutters at the foe, bursts on contact (20 damage, small blast, 56 px) or after 200 ticks; one per cast | 5 hp tithe, 500 ticks, 2 | Any hit pops it early (half blast), water extinguishes, Guard | Scorched wings flap, ember trail, burst | Dry flutter, soft whump |
| lavax | Magma Vent | trap | A hairline crack in the floor arms for 30 ticks, then erupts a lava column (22 damage, burning, 112 px) and leaves a lava pool for 100 ticks (Puddle rules, damage over time 1 per 10 ticks) | none, 600 ticks, 1 | Dash out; water or an ice attack hardens it; Guard | Glowing crack, rumble shake, spurt, cooling crust | Rumble then a fat hiss |
| sindarosa | Ashen Maw | trap | A buried maw of ash, jaws of cinder: on touch snaps shut (18 damage, roots 60 ticks, burning); not a fire bomb, it is a bite | none, 550 ticks, 2 | Cleanse removes the root; a hit from a water attack douses it; Dash before it closes (arm tell: wisps rise) | Ash heap with rising wisps, jaws snap, smoulder | Dry crunch, crackle |

### Earth

| Hero | Name | Kind | Behaviour | Cost, cooldown, cap | Counterplay | Animation | Sound |
| --- | --- | --- | --- | --- | --- | --- | --- |
| pax | Grave Tusks | trap | Bone tusks buried in the soil: on touch they burst upward, 20 damage and stun 70 ticks (longer than Spike), then crumble | none, 700 ticks, 1 | Cleanse does not remove a stun, so Guard (reduces it to a stumble) and Dash are the answers; tell: soil heaves during arming | Soil bump, tusks erupt, dust | Dull crack, stone thud |
| rokcore | Stone Husk | minion | A hunched rock-crab shape (80 hp-equivalent shell of 40) walks in front of rokcore for 300 ticks and blocks shots; it does not attack | 6 hp tithe, 650 ticks, 1 | Fire and air go around it; the shell breaks to 40 damage; melee Charge shoves it | Boulders knit into a husk, cracks spread, collapse to rubble | Grinding scrape, rock thump |
| treenoc | Gnarlroot | minion | A rooted thorn sapling that does not move: whips foes within 140 px (8 damage, light knockback every 50 ticks) for 300 ticks; roots a foe that stays near it | 5 hp tithe, 700 ticks, 2 | Fire burns it in 40 ticks (the counter), keep range, Cleanse frees the root | Sapling bursts from ground, twitching branches, rots away | Creaking wood, whip crack |

Reuse note: Bloat Slime, Rime Urchin, Ashen Maw, Grave Tusks, Magma Vent and Resonance Chime are tuned variants of the existing four
trap kinds (puddle, spike, fire bomb, gust) and reuse `trapTriggered` plumbing; the five minions (Brine Leech, Dust Devil, Mote Swarm,
Ember Moth, Stone Husk) and Gnarlroot need the new minion entity once (WP 3, first batch), then are data rows.

## 5. Prototype (view only)

The grouped bar (the default since S5; the `?ff=barGroups` flag and the flat row are retired) re-lays the existing Arcade boxes into HERO / COMMON / TEAM with a title rule over each group,
gaps between groups, the same keys, touch overlays and the one shared cooldown renderer. Code: `src/game/hud/bar-groups.ts` (pure
layout, `groupSlots`), `ActionBarView` calling it directly, unit test `bar-groups.test.ts` and e2e
`tests/e2e/action-bar-groups.spec.ts` (screenshots to `~/claudetmp/bar-groups/` at 1280x720 and 800x450). Today HERO holds abilities 1, 2
and the existing Trap (the future slot 3); COMMON holds Weather, Guard and the elemental; Cleanse appears there when the sim has it.

## 6. Follow-up work packages

2. Sim: slot model (common vs hero slots), Cleanse (shared with the elemental-cleanse agent), `Guard`/`Weather`/`Elemental` as common slots, SIM_VERSION bump.
3. Sim + view + audio: minion entity once, then one element family per batch (water, air, fire, earth), AI usage rule and a usage coverage test each.
4. Guide, Help, Tour ability info, balance pass; remove the global Trap from Help.

### Open owner idea (2026-11-13): Charge and Dash as abilities

Owner: "maybe charge, dash should be an ability". Reading: Charge and Dash stop being fixed team/common boxes and become part of each hero's kit (a hero ability, or a choice of ability for one of the hero slots), so each hero's movement option can differ per element (water slide, air blink, fire rush, earth rumble). Not decided: whether every hero keeps both, or picks one per slot. If adopted, the hotkey table above shrinks (keys 6-8 free up for Tag and others) and Charge/Dash get per-hero data, animation and sound like any ability. Revisit when the design table for the 12 heroes is reviewed.

Owner follow-up (2026-11-13): "charge, dash should be useful for melee". Design requirement: Charge and Dash must pay off in melee range (gap-close into a hit, a hit-confirm or combo extender, a dash that dodges and repositions for a counter-hit, charge with armour or knockback on contact), not just move the hero. Each per-hero Charge/Dash needs a melee use case in the table plus a sim test or ability-usage check that it connects. Today Charge is melee-only on the bar; check how often AI and players actually land hits with Dash/Charge before retuning.

## 7. Charge and Dash melee use cases (per element)

Design table for the 2026-11-13 owner follow-up above, grounded in what the sim does today (read from `src/core/data/arcade.ts`, `src/core/data/hero-style.ts`, `systems/arcade/charge.ts` and `dash.ts`; no sim change here). `tests/repo/action-bar-charge-dash-doc.test.ts` pins the rows to the roster (the 12 races in `LEGACY_RACES`, split by `HERO_STYLE`) and the numbers to `arcade.ts`.

Today's facts. Charge: 12 ticks, 5x speed, cooldown 300 ticks, 12 damage, 16 ticks hit-stun on contact. Charge is melee heroes only (`RANGED` heroes have no Charge box), armoured (hits taken while charging deal damage but no knockback or hit-stun), gives meter on arrival and buffers the primary for the next tick. Dash: 12 ticks, 3x speed, invulnerable ticks 2 to 7, recovery 6, cooldown 30, cancel window 10 ticks after a confirmed hit (cancels melee recovery); from dash tick 10 a pending attack cancels the dash; dodging a melee swing refunds the dash (SIM_VERSION 50); every hero has Dash. The roll-to-cross and super-jump variants are off or chorded and are not used below.

Columns 2 and 3 split each element's heroes by style (`none` when empty): melee heroes own Charge and Dash, ranged heroes only Dash, so ranged heroes get their melee use from Dash alone.

| Element | Charge heroes (melee) | Dash-only heroes (ranged) | Gap-close into a hit | Combo extender | Dodge into counter | Armour or knockback |
| --- | --- | --- | --- | --- | --- | --- |
| water | curomo | ishimi, morblass | Charge crosses 360 px and the 16 tick stun lands curomo's primary; ranged Dash closes a short gap only | Dash inside 10 ticks of a confirmed hit cancels recovery so the next slime or ice hit follows | Dash on invulnerable ticks through a swing, refund, then Ice Shock the recovery | Charge armour ignores the foe's counter-poke, no knockback taken; water slows are the follow-up |
| air | echo, wispera | cyclonius | Fast heroes (speed 5 to 7) Charge at 30 px per tick; cyclonius Dashes then casts at tick 10 | Dash cancel into the secondary (wind-cone, hurricane) after a landed primary | Fade or Dash out of a swing and counter before the foe recovers | Charge arrival stun, then wind knockback pushes the foe to the wall |
| fire | none | fiara, lavax, sindarosa | No Charge (all ranged): Dash is the gap-close, ending next to a fire blast | Dash cancel at tick 10 chains a fireball after a hit-confirm | Dash through a melee swing, refund, then Fireball at point blank | No armour on offer: the answer is the Dash invulnerable ticks, not armour |
| earth | pax, treenoc | rokcore | Pax (speed 5) Charges the line, armour carries it through a weak poke into ground-shock range | Charge buffers the primary so adrenaline or vines come out on the arrival tick | Rokcore Dashes out then rock-pellets; treenoc Dashes into vines range | Charge armour is the earth identity: no knockback taken, heaviest hit on arrival |

Usage check (follow-up, needs sim data): before retuning, count Dash and Charge starts that precede a confirmed hit within 20 ticks in `pnpm sim:match --tournament --json` runs, per hero. Fire has no Charge by style; giving it one is a `HERO_STYLE` change and is not proposed here.
