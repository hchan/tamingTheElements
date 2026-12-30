/**
 * Version of the simulation and of the hash definition, recorded in every replay header. Bump it with any change that
 * alters a hash for the same setup and commands, and re-record the goldens (docs/DETERMINISM.md).
 *
 * 2: agent RNG streams left SimState (rng holds the five sim streams); world flag bits follow FLAG_NAMES with the
 *    internal bits at 16+.
 * 3: Arcade only; Classic hashes unchanged. `rulesetArcade` flag (sorted last, no flag bit moves), `SimState.arcade`
 *    (length 0 in Classic), the `now()` game clock and the freeze gate (WP-arcade-flag).
 * 4: Arcade only; Classic hashes unchanged. Hit-stop: the Arcade hit path (`systems/arcade/hit.ts`) freezes the game
 *    clock by hit strength and emits `hitConfirmed`/`hitStop`; Arcade melee hits emit `damage` (WP-arcade-hitstop).
 * 5: Arcade only; Classic hashes unchanged. Hit-stun, Q4 knockback with wall clamp and one bounce, juggle and stun caps
 *    with `recovered`, `canAct` in the cast sites and movement, Tornado and Vines as 60-tick stuns; the Arcade entity
 *    block gains `wallBounced` (WP-arcade-stun-knockback).
 * 6: Arcade only; Classic hashes unchanged. Combo counter and damage scaling by hit index, counter hits (+1 stun tier),
 *    `comboEnded`, and `recovered` reason 0 when a stun runs out; the `input` slot runs the Arcade expiry
 *    (WP-arcade-combo).
 * 7: Arcade only; Classic hashes unchanged. Hyper meter per team (0..3000): hits give the attacker 800 and the victim
 *    600 per mille of the share of the victim's life removed, each cast +20; `meterLevel` when the bar count changes
 *    (WP-arcade-meter).
 * 8: Arcade only; Classic hashes unchanged. Supers: `Cmd.super` spends a bar for the generic Elemental Burst (a 160 px
 *    band, 5 strength-3 hits), a 40-tick super freeze, caster invulnerability and lock, `superStarted`/`superEnded`; the
 *    `health` slot runs `arcadeSuper` (WP-arcade-super-core).
 * 9: Classic and Arcade rule fixes from the parity audit (WP-parity-fixes); Classic hashes change on purpose. The bench
 *    rest heal repeats every 50 ticks from the bench and stops at the rest cap (legacy delay -1 repeats forever), and an
 *    enemy back in play keeps healing (legacy isBenched quirk). Classic walls hold y too: the player undoes its whole
 *    step, the enemy restores x, then y, then both (legacy stopOnSolids / resetIfOutOfBounds). Ability cooldowns and
 *    active counts move from the per-team block to the per-character `SimState.abil` (legacy abilitiesInfo is per
 *    character; Arcade casts book there too); a hit releases the count on the shooter team's current character
 *    (bullet-count-on-active). A Capture bullet on a faded target only sets the captured flag (no damage, keeps
 *    flying); on the last boss it keeps flying. A frozen character cannot swap.
 * 10: Arcade only; Classic hashes unchanged. 8-way aim: the Arcade entity block gains `aim` (the dir8 of the last held
 *    input); shots fly along it (diagonals +-speed on both axes), a diagonal melee is a (w + h) / 2 square off the
 *    caster's corner, and those hits knock back along it; the super band keeps the 4-way facing (WP-arcade-8way-aim).
 * 11: Arcade only; Classic hashes unchanged. Input buffer: the `input` slot records press edges every tick (frozen ones
 *    too) in the Arcade team block (`prevCmd`, `pressTick`, the new `pressUsed`); a primary, secondary or super press
 *    that cannot run at once runs on the first tick it can within 8 game ticks, once; primary and secondary within 3
 *    ticks are a super press when a bar is there (WP-arcade-buffer).
 * 12: Arcade only; Classic hashes unchanged. Rounds: the `cleanup` slot runs `arcadeRound` (intro 90 ticks, fight with
 *    a 4500 game-tick timer, KO with 60 ticks of half-speed slow motion after the KO hit-stop, round end 60), best of 3
 *    (`matchEnded` after 2 round wins, a draw round scores for both), time over by roster HP per mille, a full reset
 *    between rounds (meters carry over), `roundStarted`/`fight`/`ko`/`timeOver`/`roundEnded`; nobody acts or is hit
 *    outside `fight`; a KO keeps the damage multiplier; the Arcade world block gains `roundWinner` (WP-arcade-rounds).
 * 13: Arcade only; Classic hashes unchanged. Dash: `Cmd.dash` (bit 11) or a double tap of a direction within 12 game
 *    ticks starts a 12-tick dash at 3x speed (invulnerable on dash ticks 2..7, 6 ticks of recovery, ready again 30 ticks
 *    after the start), a perfect dodge (+100 meter, once per dash), and a dash within 10 ticks of a confirmed hit cancels
 *    melee recovery; `dashed`/`perfectDodge`; the Arcade entity block gains `dashDodged` and the team block
 *    `confirmTick` (WP-arcade-dash).
 * 14: Arcade only; Classic hashes unchanged. Guard and parry: holding `Cmd.guard` (bit 12) blocks every hit but a super
 *    (250 pm chip, light knockback, 8 ticks of block-stun, no combo; `guarded`) and drains the guard meter (2000 pm of
 *    the chip's share of max HP; +5 per game tick while not guarding); empty, `guardBroken` and 60 ticks of stun. A guard
 *    press opens an 8-tick parry window (`parried`, no damage, 10 ticks of hit-stop, +150 meter; projectiles reflect,
 *    melee attackers are stunned 20); a whiffed window locks parries for 20 ticks. The Arcade entity block renames
 *    `guardState`/`guardMeter` to `blockUntil`/`guardDrain` (WP-arcade-guard-parry).
 * 15: Arcade only; Classic hashes unchanged. Weather: `Cmd.weather` (bit 14, buffered) calls the caster's element
 *    weather (Sun, Rain, Sandstorm, Gale, Eclipse) for 500 game ticks; a new one replaces, the same one refreshes;
 *    1500-tick cooldown per character, 16 ticks of recovery (counter-hittable), +50 meter; hits of the favoured element
 *    x1.2 and of its counter /1.2 (after the chart, before combo scaling); `weatherChanged`/`weatherEnded`. The Arcade
 *    entity block gains `weatherReadyAt`, the team block a sixth press tick, the world block the weather slot
 *    (WP-arcade-weather).
 * 16: Arcade only; Classic hashes unchanged. Elemental clash: the `collision` slot runs `arcadeClash`; overlapping
 *    projectiles of opposing teams clash by their owners' elements, the advantaged one survives with damage
 *    `max(hp - loserHp / 2, hp / 4)`, any other relation destroys both; `clash`, +50 meter to each side
 *    (WP-arcade-clash).
 * 17: Arcade only (data); Classic hashes unchanged. Arcade numbers: per race, max HP is `floor(maxHealth * hpPm /
 *    1000)` and ability hits deal `damagePm / 1000` (after the weather, before the combo scale; the super is not
 *    scaled), from ARCADE_RACE_NUMBERS (default 4000 / 1000); hit-stun by strength is 32/38/44/48 (was 12/16/22/26);
 *    the guard drain is 8000 pm (was 2000); Fireball and Crimson Fire cool down in 26 and 18 game ticks (Classic 30
 *    and 20; `cooldownTicksFor`) (WP-arcade-numbers).
 * 18: Arcade only; Classic hashes unchanged. Tag team: a tag (the swap keys) needs the active character free and books
 *    150 game ticks (Classic 250); the partner enters at the outgoing spot with its facing and aim, 20 ticks of
 *    invulnerability (60 after a KO) and a free primary cast (the entrance attack; `tagIn`); a bullet hit releases the
 *    count on its shooter (bullet-count-on-active fixed in Arcade); benched characters heal 10 pm of max HP every 10
 *    game ticks up to the rest cap, and only while benched (rest-heal-enemy-in-play fixed in Arcade) (WP-arcade-tag).
 * 19: Arcade only; Classic hashes unchanged. Weather power: weather is locked until the team's weather charge (a new
 *    team field, 0..1000 pm, reset each round) reaches WEATHER_CHARGE_FULL; ranged heroes (primary range/omni) gain
 *    WEATHER_CHARGE_CAST per primary or secondary cast, the others WEATHER_CHARGE_STEP per walked tick; a cast spends
 *    the whole charge and the 1500-tick cooldown becomes a 50-tick lockout (WP-arcade-weather-charge).
 * 20: Arcade only; Classic hashes unchanged. Arcade playfield insets (top 200, bottom 80 px): the Arcade arena is the
 *    rectangle between the top HUD rows and the action bar, for movement, knockback, entrances, spawns and projectile
 *    expiry; the start row is its centre (WP-arcade-playfield-bounds).
 * 21: Arcade only; Classic hashes unchanged. Stage terrain: each round draws 3 to 5 point-symmetric element patches
 *    (stage from the seed, then the weather: a cast swaps the stage and patches after a 30-tick telegraph); a fire
 *    patch doubles its own-element hero's damage, water heals 10 pm of max HP per 50 ticks, earth is a rock for the
 *    other elements (blocks bodies and every shot but an earth hero's), air doubles speed; the total modifier is
 *    capped at 2500 pm; new Arcade state slots (stage, patches, team in-patch flag) (WP-arcade-terrain).
 * 22: Arcade only; Classic hashes unchanged. 2v2 tune: a hero's Arcade max HP in a two-hero roster is further scaled by
 *    ARCADE_2V2_LIFE_PM (per race, default 600 pm; 1v1 unchanged), benched heroes heal 3 pm per 10 ticks (was 10), and
 *    the scripted Arcade AI of a tag team fires along rock-cut lines for part of every 256 ticks, so that 2v2 rounds
 *    end instead of timing out (WP-arcade-2v2-tune).
 * 23: Arcade only; Classic hashes unchanged. The four super archetypes and their 12 race variants replace the generic
 *    Elemental Burst: Inferno Beam, Vortex, Quake Rings, Tidal Wave (FUN-DESIGN 2.5); new statuses (super speed, super
 *    armour, tidal slow); the super id rides in the super entity's hitMask (WP-arcade-supers).
 * 24: Arcade only; Classic hashes unchanged. Melee Charge (FUN-DESIGN 2.17): `Cmd.charge` (bit 15, buffered) rushes a
 *    melee hero up to 360 px along the 8-way line towards the opponent (12 ticks at 5x speed), a touch lands a light hit
 *    with 20 ticks of hit-stun and a free primary, 300-tick cooldown; `chargeStarted`/`chargeEnded`. The Arcade entity
 *    block gains `chargeUntil`/`chargeReadyAt`, the team block a seventh press tick; CHORD_FLAG moves to bit 7
 *    (WP-arcade-charge).
 * 25: Arcade only (data); Classic hashes unchanged. The Eternal Void, the World Tour's final boss, gets its own
 *    ARCADE_RACE_NUMBERS row [580, 1000] (was the default 4000 / 1000): 580 HP alone, legacy damage, so a 3-hero team
 *    can beat it (boss probe, FUN-DESIGN 2.18) (WP-tour-void-boss).
 * 26: Arcade only; Classic hashes unchanged. Snag (FUN-DESIGN 2.20) replaces Capture in Arcade: the Entangling Vines
 *    melee sits on a Snag slot of Treenoc, Wispera (sonar-blast), Curomo (shards-of-ice) and Echo (fade), a 240 x 40 px
 *    throw along the aim with a 400-tick cooldown that roots (no walk, Dash or Charge) for 60 ticks; fire shots and a
 *    Sun cast free it, guard wastes it, 75 ticks of immunity follow; `snag` event. The Arcade entity block gains
 *    `rootUntil`/`rootImmuneUntil`; the Arcade AI throws it (WP-snag).
 * 27: Arcade only; Classic hashes unchanged. Snag tuning (WP-snag-tune, FUN-DESIGN 2.20): the throw hurts (SNAG_DAMAGE 30
 *    before the thrower's damagePm) and stuns 20 ticks (SNAG_STUN_TICKS; the old vines hit stunned 60); new
 *    ARCADE_RACE_NUMBERS rows for Treenoc, Wispera, Curomo and Echo and re-fit 2v2 life factors; the Arcade AI no longer
 *    throws with overlapped boxes (the rope starts behind the foe and missed) and steps away to open the gap instead.
 * 28: Arcade only; Classic hashes unchanged. Smarter Arcade AI (WP-arcade-ai-smarter, FUN-DESIGN 2.21): guard reflex, Hard
 *    sidestep dash, spacing, Hard super on a rooted foe, Rushdown charge, Hard weather and earlier tag; agent memory grows.
 * 29: Arcade only; Classic hashes unchanged. Auto-face (WP-arcade-auto-face, FUN-DESIGN 2.22): with no diagonal held, the Arcade aim and
 *    4-way facing follow the foe, so attacks face the opponent whichever way the hero was moving; a held diagonal still overrides.
 * 30: Arcade only; Classic hashes unchanged. Curomo's Arcade numbers 6300/1560 -> 6000/1250 hpPm/damagePm (Arcade tournament win rate
 *    87.5% -> 60%, the outlier of docs/ABILITY-AUDIT.md finding 1); Classic data untouched.
 * 31: Arcade only; Classic hashes unchanged. Arcade numbers re-fit (8-seed tournament, every race 45-57%): wispera 7900/1400 -> 7300/1280
 *    (66%), echo 5300/1530 -> 6200/1600 (35%), cyclonius 4490/1010 -> 4800/1080 (39%), morblass 3370/930 -> 3950/1070 (40%),
 *    curomo 6000/1250 -> 5800/1200, fiara 5140/1450 -> 5400/1520 (docs/ABILITY-AUDIT.md finding 3); Classic data untouched.
 * 32: Arcade only; Classic hashes unchanged. Panning wide arena (WP 38d): the Arcade playfield is ARCADE_ARENA_WIDTH = 1920
 *    wide (was 1280); fighters start on the old 1280 span centred in it (x 480 and 1360, ARCADE_P1/P2_START_X), the round
 *    reset and the terrain spawn keep-clear use the same spots, and terrain layouts are drawn about the new centre (960).
 * 33: Arcade only; Classic hashes unchanged. Traps (WP 39): command bit 6 is Trap in Arcade (Classic keeps it as capture);
 *    the `traps` system after `movement`; the Arcade block grows (entity trapReadyAt/trapSlowUntil, a trap press slot per
 *    team, a 4 x 7 world trap table), so every Arcade hash changes even with no trap cast.
 * 34: Arcade only; Classic hashes unchanged. Trap tuning (WP 39e, ideas/done/trap-balance-findings.md): lives after
 *    arming bomb 150 -> 120, puddle 300 -> 250, spike 200 -> 160, gust 200 -> 150; Puddle slow 600 -> 500 pm and linger
 *    40 -> 60 ticks; Gust knockback 224 -> 288 Q4; a Fire Bomb or Spike hit is its base times the owner race's damagePm,
 *    floored at TRAP_HIT_FLOOR 20 before the element chart (Sindarosa, Rokcore and Lavax traps hit for 13 to 19 before).
 * 35: Arcade only; Classic hashes unchanged. AI trap follow-up (WP 39f, ideas/done/ai-trap-use.md): the Normal plant rate
 *    80 -> 240 pm per tick, and Normal and Hard press a foe held by their Puddle or just shoved by their Gust (a Charge, else
 *    close in); the hash definition is unchanged, only scripted-AI commands differ.
 * 36: Arcade only (data); Classic hashes unchanged. Lavax's Arcade life hpPm 3500 -> 3900 (damagePm 870 unchanged): 24-seed Normal win rate
 *    40.5% -> 44.7%, no other race moves by more than 3.4 pp (ideas/done/arcade-low-races-analysis.md); Classic data untouched.
 * 37: Arcade only (data); Classic hashes unchanged. Arcade life hpPm Cyclonius 4800 -> 5000, Rokcore 2470 -> 2600, Lavax 3900 -> 4000
 *    (damagePm unchanged; the 3v3 tag golden script fires 18 blasts, was 16): 24-seed Normal win rates 41.7/44.7/44.7% -> 47.7/47.0/45.1%, every race 45.1-54.9%
 *    (ideas/done/arcade-low-races-analysis.md); Classic data untouched.
 * 38: Arcade only (scripted AI); Classic hashes unchanged. The scripted Arcade AI's follow-up memory (press window [14], own Gust
 *    count [15]) is reset outside the `fight` phase, so the Gust count dropping to 0 at the round reset no longer opens a spurious
 *    45-tick press at the start of a round, and a leftover window from the last round is dropped
 *    (ideas/done/ai-round-reset-gust-window.md); the hash definition is unchanged, only scripted-AI commands differ.
 * 39: Arcade only; Classic hashes unchanged. Elemental ability (FUN-DESIGN 2.24, ideas/done/elemental-ability.md): command
 *    bit 10 (swap4, which Arcade never has) is the elemental press, buffered; Ember (fire: damage dealt x1.25), Gale (air: walk
 *    x1.3), Stoneskin (earth: damage taken x0.8) for 250 game ticks, Cleanse (water: ends its Snag root, Puddle slow, Ice Blast and
 *    tidal slows); cooldown 1750 ticks (water 1250), none for void heroes; the Arcade entity block gains elemReadyAt/elemUntil,
 *    the team block a ninth press tick (CHORD_FLAG moves to bit 9); `elementalCast`/`elementalEnded`; the scripted Arcade AI uses it.
 * 40: Arcade only (data); Classic hashes unchanged. Team life table: ARCADE_2V2_LIFE_PM lavax 537 -> 900, wispera 1050 -> 700 (2v2/3v3 balance probe:
 *    Lavax was the weakest team hero, Wispera the strongest; against the Normal AI 2v2 Lavax 55.9% / Wispera 55.7%) (WP 44).
 * 41: Arcade only; Classic hashes unchanged, and so is every 1x hero. Giant heroes (ideas/done/giant-heroes-size-for-speed.md, data/size.ts):
 *    a per-character integer size in percent; Rokcore is 200 (2x): a 160 x 160 box spawned on the 1x centre, +45% life, +12% damage,
 *    knockback taken / 1.6 and walk and dash speed x0.72 (Classic ignores size).
 * 42: Arcade only; Classic hashes unchanged. Sudden death (ideas/done/sf-round-timer-draws.md): a draw round that leaves both
 *    teams on ROUNDS_TO_WIN starts one extra round at 10% life with a 1500-tick timer (new world slot `ArcadeW.sudden`;
 *    the terrain patch table moves up one); the match winner is then the team with more round wins.
 * 43: Arcade only; AI only (Classic hashes unchanged). Combo follow-up: during a hit stun Normal and Hard heroes step onto the stunned foe's
 *    line (ranged) or close in (melee) when a slot is ready, and use Charge as a follow-up from range.
 * 44: Arcade only; AI only (Classic hashes unchanged). Zoning: a Normal or Hard ranged hero (primary ability ranged) loses its step towards the foe inside
 * 760 px (larger axis) and backs off inside 500 px when it has no attack press, whatever rule asked for the step (ideas/brainstorm/ranged-heroes-fight-at-melee-range).
 * Re-recorded: the Arcade goldens (AI-driven commands changed).
 * 45: Arcade only; Classic hashes unchanged. Giant heroes slice 2 (ideas/done/giant-heroes-size-for-speed.md): Ishimi is a 1.5x mid-size (150: 120 x 120 box,
 *    life x1.225, damage x1.06, knockback / 1.3, speed x0.86; hpPm 6400 -> 4800, dmgPm 1550 -> 1420 to compensate), and a Snag root lasts
 *    less on a bigger hero (-250 pm per extra 1x, floor 400 pm; 2x root 45 ticks). Sizes up to 4x (3x curves) were already supported.
 *    Re-record reason: Ishimi stats and Snag duration change Arcade outcomes (goldens, Arcade baselines).
 * 46: Arcade only; Classic hashes unchanged. Balance retune after giant heroes slice 2 (ideas/done/balance-outliers.md): data-only
 *    ARCADE_RACE_NUMBERS changes for pax, wispera, sindarosa, cyclonius, fiara, curomo, echo, morblass, treenoc and rokcore (Arcade 1v1
 *    tournament, was pax 63.6 percent and wispera 37.5, now every race 46.6-52.8). Re-record reason: Arcade numbers change Arcade
 *    outcomes (Arcade goldens, Arcade baselines).
 * 47: Arcade only; Classic hashes unchanged. Common Cleanse (ideas/done/elemental-cleanse.md): `Cmd.cleanse` (bit 9, the swap3 bit, buffered as
 *    Press 9) ends the caster's Snag root, Puddle slow, Ice Blast and tidal slows for all 12 heroes, cooldown 500 ticks, new event
 *    `cleanse {element, team, cleared}`; Arcade entity block 24 -> 25 ints (`cleanseReadyAt`), team block 22 -> 23 (pressTick 9 -> 10 slots);
 *    Normal and Hard AI press it when rooted or slowed. Re-record reason: the Arcade state layout, the AI commands and the
 *    new press change Arcade hashes and outcomes (Arcade goldens, Arcade baselines).
 * 48: Arcade only; AI only (Classic hashes unchanged). 2v2 time-over fix (ideas/done/2v2-time-over-regression.md): the SIM_VERSION 44 zoning clamp
 *    is off while the hero has a living partner to tag in (`partnerPm >= 0`), so team matches close in again. Two ranged heroes per side kept out of range
 *    and the 2v2 time-over rate went 2.3 percent (43) -> 13.4 (44); it is 3.5 now (Arcade 2v2, `fun:report --team-size 2 --all`). Re-record reason: the AI
 *    commands of every 2v2 or 3v3 Arcade match change (Arcade goldens, Arcade baselines).
 * 49: Arcade only; Classic hashes unchanged. 2v2 balance retune (ideas/done/arcade-balance-after-cleanse.md): data-only `ARCADE_2V2_LIFE_PM` changes
 *    (the 2v2 tournament played fixed partner teams, curomo+morblass 70 percent and cyclonius+pax 27, race spread 26.1-70.5; now 42.0-58.0). The 1v1
 *    Arcade tournament is unchanged (43.8-53.4 percent). Re-record reason: 2v2 life changes Arcade 2v2 outcomes (Arcade 2v2 goldens and baseline).
 * 50: Arcade only; Classic hashes unchanged. Melee-useful Charge and Dash (ideas/done/action-bar-rethink-hero-kits.md): a charging hero is armoured
 *    (hits deal damage but no knockback or hit-stun), the arrival hit is medium strength (CHARGE_DAMAGE 8 -> 12, CHARGE_STUN_TICKS 20 -> 26), and a
 *    melee swing through an invulnerable dasher is a perfect dodge (+meter) that readies the dash again at once. Re-record reason: Charge and
 *    Dash outcomes change Arcade hashes (Arcade goldens, Arcade baselines).
 * 51: Arcade only; Classic hashes unchanged. Shorter round intro (ideas/done/qa-r8-scorecard-and-status.md, passive first seconds):
 *    `ROUND_INTRO_TICKS` 90 -> 70 (1.4 s, ROUND n then FIGHT, as Street Fighter). Re-record reason: every Arcade round starts 20 ticks earlier, so Arcade
 *    hashes and outcomes change (Arcade goldens, Arcade baselines).
 * 52: Arcade only; Classic hashes unchanged. Super payoff (ideas/done/qa-r15-super-payoff-weak.md): every super's damage x3 (beam hit 12 -> 36, vortex
 *    9 -> 27, quake ring 20 -> 60, tidal wave 50 -> 150) and the heal shares of Phoenix Rise 100 -> 35 pm and Siren Gale 150 -> 50 pm, so a full-meter super
 *    at point blank takes about 30 percent of the foe's life (was 10 percent; 144 race pairs, mean 10.2 -> 30.0, min 4 -> 13, max 33 -> 79 on a chart edge).
 *    Re-record reason: super damage changes Arcade outcomes (Arcade goldens, Arcade baselines).
 * 53: Arcade only; Classic hashes unchanged. Post-super balance retune (ideas/done/balance-post-super.md): data-only `ARCADE_RACE_NUMBERS` life changes (2v2 factors rescaled so 2v2 life is unchanged) after the x3 supers
 *    moved Arcade win rates (1v1 spread 39.2-58.0 percent; now 44.9-54.0, 16 seeds): hpPm curomo 5780 -> 5450, cyclonius 5090 -> 5600, echo 6330 -> 6500, fiara 5230 -> 4600, ishimi 4800 -> 5000, pax 5100 -> 4850, rokcore 2060 -> 1850, wispera 7550 -> 7850. Re-record reason: life changes
 *    every Arcade hash and outcome (Arcade goldens, Arcade baselines).
 * 54: Arcade only; Classic hashes unchanged. Stage hazards (ideas/done/stage-selection-hazards.md, systems/arcade/hazard.ts): one telegraphed hazard
 *    of the stage's element at a time, HAZARD_FIRST_TICKS into a fight and then every HAZARD_PERIOD_TICKS plus a seeded jitter, each with a
 *    HAZARD_WARN_TICKS (1 s) warning: a fire lava-vent lane (4 percent of max life), a water tide drifting both fighters 1 px per tick for 3 s, an earth
 *    rockfall on a fighter's spot (5 percent) and an air gust band (1 px per tick, 4 while dashing or knocked back). Hazard damage never KOs and skips
 *    invulnerable fighters. Ten new Arcade world ints (`HAZARD_BASE`) and three event kinds (76..78). Re-record reason: stage hazards add hashed
 *    Arcade world state and change Arcade outcomes (Arcade goldens, Arcade baselines).
 * 55: Arcade only; AI only (Classic hashes unchanged). Hazard dodge (ideas/done/stage-selection-hazards.md): `ArcadeView.hazard` shows the live
 *    hazard's box and game ticks to its strike, and the scripted AI walks out of a warned lava lane, rockfall square or gust band by the shortest way
 *    that fits the playfield once its level's reaction time (ARCADE_AI_KNOBS) has passed, and stops a step back in (Easy is blind half the time, as
 *    for traps; a tide has no way out). Re-record reason: the AI commands of every Arcade match with a hazard change (Arcade goldens, Arcade baselines).
 * 56: Arcade only (Classic hashes unchanged). Fairer earth rockfall (ideas/done/qa-r20-ai-hazard-dodge-not-observed.md): the rock is
 *    HAZARD_ROCK_PX 112 (was 176) and the earth warning HAZARD_EARTH_WARN_TICKS 100 (2 s, was 50; other hazards keep 50; `hazardWarnTicks(kind)`,
 *    the AI reaction counts from the warning's start). Probe, 96 seeds: fighters inside at the strike Normal 41.2 to 21.0 percent, Hard 31.7 to 13.5.
 *    Re-record reason: earth strike box, timing and AI dodge change every Arcade earth-stage match (Arcade goldens, Arcade baselines).
 * 57: Arcade only (Classic hashes unchanged). Pax balance (Arcade 1v1 Pax 57.4 percent, target <= 54): Titan Slam ring damage 55 (was the quake's 60).
 *    Pax 57.4 to 52.3 percent, every other race within 1.7 pp. Re-record reason: Pax's super hits softer (Arcade goldens, Arcade baselines).
 * 58: Arcade only (Classic hashes unchanged). Supers land on time (ideas/done/qa-r27-super-no-sfx-and-late-damage.md; first damage was
 *    frame 41, now 17): SUPER_FREEZE_TICKS 16 (was 40) and a front-loaded opener (the first hit that lands, full super hit-stop) then lighter
 *    follow-ups with SUPER_FOLLOW_STOP_TICKS 4 of hit-stop: Inferno Beam 90 then 20 every 5 for 25 ticks (was 36 every 6 for 30), Vortex 64
 *    then 18 for 30 (was 27 for 36), Quake 90 then 32 with rings every 6 (was 60 every 10), Titan Slam 92 then 37; quake rings grow by a giant
 *    caster's extra width (`quakeRingSide`, so Rokcore's first ring reaches an adjacent foe); Tidal Wave 20 px per tick (was 12). Totals per
 *    super stay about as before (tools/sim/super-timing.ts). Re-record reason: super timing and damage change every Arcade match with a super
 *    (Arcade goldens, Arcade baselines).
 * 59: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Curomo balance (2v2 win rate 42.0 percent, target >= 45): ARCADE_2V2_LIFE_PM curomo 732 to 800.
 *    Curomo 2v2 42.0 to 48.9 percent. Re-record reason: Curomo's tag-team life changes Arcade 2v2 outcomes (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 60: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance (ideas/done/balance-2v2-echo-pax-r37.md step 1): ARCADE_2V2_LIFE_PM
 *    curomo 800 to 768 (-4 percent), sindarosa 773 to 812 (+5 percent). Re-record reason: tag-team life of two races changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 61: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance step 2 (ideas/done/balance-2v2-echo-pax-r37.md): ARCADE_2V2_LIFE_PM
 *    pax 612 to 594 (-3 percent), ishimi 633 to 671 (+6 percent). Re-record reason: tag-team life of two races changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 62: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance step 3 (ideas/done/balance-2v2-echo-pax-r37.md): ARCADE_2V2_LIFE_PM
 *    treenoc 715 to 680 (-5 percent), wispera 600 to 640 (+7 percent). Re-record reason: tag-team life of two races changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 63: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance step 4 (ideas/done/balance-2v2-echo-pax-r37.md): ARCADE_2V2_LIFE_PM
 *    curomo 768 to 736 (-4 percent), ishimi 671 to 720 (+7 percent). Re-record reason: tag-team life of two races changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 64: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance step 5 (ideas/done/balance-2v2-echo-pax-r37.md): ARCADE_2V2_LIFE_PM
 *    cyclonius 788 to 843 (+7 percent), pax 594 to 575 (-3 percent). Re-record reason: tag-team life of two races changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 65: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Random-partner balance step 6 (ideas/done/balance-2v2-echo-pax-r37.md): ARCADE_2V2_LIFE_PM
 *    sindarosa 812 to 845 (+4 percent). Re-record reason: tag-team life of one race changes Arcade 2v2 outcomes
 *    (Arcade 2v2 goldens, Arcade 2v2 baseline).
 * 66: Arcade only (Classic hashes unchanged). Movement feel (ideas/done/mvc-dash-roll-cancel.md, FUN-DESIGN 2.3a): walk ramps up (WALK_ACCEL_PM), brakes
 *    (WALK_BRAKE_PM) and turns (WALK_TURN_PM) instead of starting and stopping instantly; the dash follows DASH_CURVE_PM (fast start, slow tail, same
 *    distance); a primary or secondary press from dash tick 10 cancels the dash into the attack; walls slide along the free axis. Re-record reason:
 *    every Arcade movement trajectory changes (Arcade goldens, Arcade 1v1 and 2v2 baselines). Same version: ARCADE_RACE_NUMBERS and
 *    ARCADE_2V2_LIFE_PM retuned so the movement change keeps the race win rates in 45-55 (see docs/BALANCE.md).
 * 67: Arcade only (Classic hashes unchanged). Backward walk (owner request): walking with the held x pointing away from the foe's x runs at
 *    BACKWARD_WALK_PM = 500 (50 percent) of forward speed (x only; vertical and no-foe unchanged). Re-record reason: every Arcade trajectory
 *    with a retreating hero changes (Arcade goldens, Arcade 1v1 and 2v2 baselines).
 * 68: Arcade only (Classic hashes unchanged). Roster WP 0.1: the special hit def ids are pinned out of the ability index range
 *    (SUPER_DEF 0x100, CHARGE_DEF 0x101, TRAP_BOMB_DEF 0x102, TRAP_SPIKE_DEF 0x103; they were 30..33, right after the abilities) so the
 *    roster can grow without shifting them; no behaviour change. Re-record reason: the super effect entity's hashed `defId` changes
 *    (Arcade goldens with a super); outcomes are identical.
 * 69: Arcade only (Classic hashes unchanged). Roster WP 0.4 style-align (owner-approved 2026-11-14, ideas/done/roster-24-heroes.md): the
 *    Arcade RANGED flag follows HERO_STYLE instead of the primary ability's kind. Fiara, Morblass and Rokcore become ranged (no Charge; weather
 *    charge by casting), Wispera melee (Charge; weather charge by walking); the AI's spacing for the four flips with them. ARCADE_RACE_NUMBERS
 *    re-fit for wispera (was 57.4%) and ishimi (38.6% once the four moved); ARCADE_2V2_LIFE_PM nudged for fiara, morblass and rokcore.
 *    Re-record reason: four heroes change Charge, weather charge and AI spacing (Arcade goldens, Arcade 1v1 and 2v2 baselines; the
 *    Classic goldens change only in the header simVersion).
 * 70: Arcade only (Classic hashes unchanged). Crowd-control core (CB0, ideas cc-anim plan): new default-off flag `withCrowdControl` (sorts last,
 *    bit 128), status ids 10-15 (dazed, iced, downed, silenced, hidden ccWard and kindled), diminishing returns, events 79-81. With the flag off
 *    nothing changes. Re-stamp reason: new default-off CC flag and core; no behaviour change with it off (only the header simVersion of the
 *    replay fixtures moves; inputs and checkpoints are identical).
 * 71: Arcade only (Classic hashes unchanged). Fire Blast falloff (ideas/done/dragon-fading-fireball.md, FUN-DESIGN 2.27): the blast grows 2 px
 *    per axis per tick for its first 20 ticks (75x15 to 115x55, centred, clamped at the left and top walls) and, after 20 ticks at full damage,
 *    loses 10 pm of its spawn damage per tick down to 450 pm (fireBlastFadePm, src/core/sim/arcade-numbers.ts); hit strength stays heavy.
 *    Re-record reason: every Arcade Fire Blast hit, clash and miss changes (Arcade goldens, Arcade 1v1 and 2v2 baselines; the Classic goldens
 *    change only in the header simVersion).
 * 72: Arcade only (Classic hashes unchanged). Roster-24 batch 1: four new heroes appended after wispera (kindrel, nykra, quarrak, hyalia;
 *    character index 14-17), ability set C appended after set B (ember-bite, cinder-spray, hoof-crash, kelp-lash, boulder-roll,
 *    stinging-filament, bell-pulse; def indices 30-36; hurl-rock reused), supers 13-16, per-hero Arcade numbers, sizes and boxes, and an Arcade
 *    cooldown override for hurl-rock. New defs mean new behaviour for online peers. Re-record reason: new Arcade heroes change the Arcade
 *    round-robin baselines (1v1 and 2v2, which now include 16 heroes) and add an Arcade golden; existing goldens change only in the header
 *    simVersion.
 * 74: Arcade only (Classic hashes unchanged). Roster-24 batch 3: four new heroes (ouroth, abyssor, vortigal, umbrel; character index 22-25),
 *    abilities wyrm-coil, scorch-breath, tentacle-lash, abyssal-pull, stoop, talon-rake, spore-burst, mycelium-mend (def indices 45-52),
 *    supers 21-24, new primitives (grab that beats Guard and Parry and throws, pull via pullPx, wound status id 17 with a pulse system),
 *    per-hero Arcade numbers, sizes. Re-record reason: new Arcade heroes change the Arcade round-robin baselines (1v1 and 2v2, now 24
 *    heroes) and add an Arcade golden; the new `wound` system step changes no existing hash, existing goldens change only in the header simVersion.
 * 73: Arcade only (Classic hashes unchanged). Roster-24 batch 2: four new heroes (brazgor, glimmaw, durrok, zephra; character index 18-21),
 *    abilities forge-gore, molten-hide, lure-orb, abyss-flash, tusk-gore, bristle-stomp, static-mote, skitter (def indices 37-44), supers 17-20,
 *    new primitives (cast lunge/hop via lungePx, hovering projectile via hoverStopPx, thorns status, centred melee burst), per-hero Arcade
 *    numbers, sizes. Re-record reason: new Arcade heroes change the Arcade round-robin baselines (1v1 and 2v2, now 20 heroes) and add an
 *    Arcade golden; existing goldens change only in the header simVersion.
 * 75: Arcade only, flag withOverTime (default off; Classic and flag-off Arcade hashes unchanged): over-time statuses burning 18, venom 19,
 *    mending 20 with a pulse system (overTime slot) and Burn riders on crimson-fire and scorch-breath. Re-record reason: header simVersion only
 *    (no existing input or checkpoint changes).
 * 76: Arcade only, AI only behind withOverTime (flag-off hashes unchanged): the scripted AI cleanses burning (2+ stacks) and venom while hurt.
 *    Re-record reason: new flag-on golden arcade-ot; existing goldens change only in the header simVersion.
 * 77: Arcade only, 2v2/3v3 only (Classic and Arcade 1v1 hashes unchanged): roster-24 balance batch 3, `ARCADE_2V2_LIFE_PM` retuned for vortigal, quarrak,
 *    durrok, brazgor, hyalia, glimmaw, abyssor, umbrel and (released) sindarosa from a 26-base-seed full-roster 2v2 tournament. Re-record reason:
 *    tag-team goldens move with team life; the Arcade 2v2 baseline is re-recorded.
 * 78: Arcade only, 2v2 only (Classic, Arcade 1v1 and 3v3 hashes unchanged): `ARCADE_2V2_LIFE_SCALE_PM` = 1300 scales 2v2
 *    hero life on top of the v77 `ARCADE_2V2_LIFE_PM` table so the 2v2 round median reaches the nightly fun-gate band
 *    (44.3 s -> 62.2 s, 8 seeds). Re-record reason: 2v2 tag-team goldens move with 2v2 life; the Arcade 2v2 baseline is
 *    re-recorded; every other replay fixture changes only its simVersion header.
 * 79: Arcade only, AI only (Classic and every stored hash unchanged): the scripted AI escalates after a quiet spell (800 ticks: more plans, no guard
 *    reflex, walks in under threat, the 2v2 clash breaker also in 1v1; 1100 ticks: charge, trap, super, dash). Re-record reason: every
 *    replay fixture changes only its simVersion header.
 * 80: Arcade only, AI only (Classic and every stored hash unchanged): defence fatigue. Each defended threat in a row (at most one per 50 ticks)
 *    takes 120 pm off the plan scales (floor 50% Normal, 40% Hard, none on Easy), the guard reflex stops after 3, a hit or 150 quiet ticks
 *    resets it. Re-record reason: every replay fixture changes only its simVersion header.
 * 81: Arcade only, AI only (Classic and every stored hash unchanged): kit use. A ring (Bell Pulse, Cinder Spray) presses only with the foe
 *    inside 160 px, a heal only below 55% HP with no shot on the way, Skitter only to leave a close foe or a wall, Molten Hide only against a
 *    foe inside 200 px; centred melee (Abyss Flash) is read with the explosion reach. Re-record reason: every replay fixture changes only its
 *    simVersion header.
 * 82: AI only (agents outside SimState): Hard defence fatigue no longer resets on chip; no rule or data change; goldens header-only.
 * 83: AI only (agents outside SimState): rock look-ahead fix, Hard only. A step is tested as the box swept over the whole 8 px look-ahead
 *    (not just its end box), walls need only a 3 px probe, and a dash into a rock is slid as a walk; no rule or data change. Re-record reason:
 *    every replay fixture changes only its simVersion header; Normal and Easy are unchanged, so the balance baselines are not re-recorded.
 * 84: Arcade corner pushback (a close hit's wall-swallowed knockback pushes the attacker back) plus Hard AI never stands inside its foe;
 *    Classic unchanged. Re-record reason: rule change, all Arcade replay hashes; Classic replays header-only; both Arcade balance baselines re-recorded.
 * 85: AI only (agents outside SimState): Hard holds off a foe pinned at a wall. When the foe is within 48 px of a wall and Hard is on the
 *    field side (ties count), Hard keeps a gap (32 px melee, 144 px ranged), steps away from any overlap even while the foe is stunned or
 *    rooted, and stops walking in; off while Hard is stunned, frozen, in a super, dashing, guarding, charging or trapping, and after 400
 *    ticks without damage. No rule, data or RNG change. Re-record reason: every replay fixture changes only its simVersion header; Normal
 *    and Easy are unchanged, so the balance baselines are not re-recorded.
 * 86: Arcade only (Classic hashes unchanged). Data-only life retune (owner: work on balance a bit more; docs/BALANCE.md): ARCADE_RACE_NUMBERS life wispera 7575 -> 7365 and treenoc 6050 -> 6215 (1v1 re-fit after the v84 shift), with ARCADE_2V2_LIFE_PM wispera 632 -> 650 and treenoc 714 -> 695 so their 2v2 and 3v3 life is bit-identical; ARCADE_2V2_LIFE_PM ishimi 720 -> 670, morblass 920 -> 865, fiara 760 -> 730, cyclonius 770 -> 810 (32-seed random-partner 2v2). Re-record reason: data change; Arcade replays arcade-cc, -elemental, -ot, -tag, -tag3, -traps and -weather change hashes, the rest only the simVersion header; both Arcade balance baselines re-recorded.
 * 87: Arcade only (Classic hashes unchanged). Layout and command bit for Run Away / Run Towards (FUN-DESIGN 2.29): Cmd.run = bit 16
 *    (commands are 17-bit, CMD_MAX 0x1ffff), Press.run, ArcadeT.dirRise (the last rising direction edge), CHORD_FLAG moves 1 << 10 -> 1 << 15,
 *    ArcadeE gains runUntil and runReadyAt (ARCADE_E 25 -> 27, ARCADE_T 23 -> 25). No behaviour yet; nothing sets bit 16 and the AI never presses it.
 *    Re-record reason: Arcade replay hashes change with the block size, Classic replays change only the simVersion header; balance unchanged.
 * 88: Arcade only (Classic hashes unchanged). Run Away / Run Towards behaviour on Cmd.run (FUN-DESIGN 2.29; arcade/run.ts, run-move.ts):
 *    a 250 tick run along the foe line (ranged heroes away, melee towards), cooldown 350 ticks from its end, `runStarted`/`runEnded`
 *    events (84, 85), view.run and runIn/running, the dash takes the run direction, tag-out ends it. No real input or agent sets bit 16 yet.
 *    Re-record reason: new arcade-run golden; every other golden changes only the simVersion header.
 * 89: Arcade only (Classic hashes unchanged). The scripted AI uses Run Away / Run Towards on Normal and Hard, never on Easy (FUN-DESIGN 2.29;
 *    scripted-ai/arcade.ts `runStep`; ArcadeView gains runIn, running, runAway; AI memory 20 -> 23 slots): a ranged hero runs away from a foe within 260 px
 *    and breaks the run past 520 px, cornered or stuck, a melee hero runs in from 200 px while its Charge is on cooldown. Win rates move by design.
 *    Re-record reason: AI behaviour change; goldens change only the simVersion header unless a recorded Arcade AI match uses Run; the Arcade balance baselines are re-recorded.
 * 90: Arcade only (Classic hashes unchanged). Roster-24 step S for Kindrel, the kit de-dupe: Ember Bite becomes a rapid light chain (damage 12 -> 8,
 *    cooldown 500 -> 340 ms, up to 3 active, recovery 250 -> 150 ms, box 56x36 -> 48x34, hit strength forced light in HIT_STRENGTH_OVERRIDE) so it no longer
 *    repeats Talon Rake and Bristle Stomp (medium melee jabs); Cinder Spray is unchanged. Release set stays empty. Win rates move for Kindrel only.
 *    Re-record reason: a recorded Arcade match with Kindrel changes; every other golden changes only the simVersion header.
 * 91: Arcade only (Classic hashes unchanged). Roster-24 step S for Brazgor, the kit de-dupe: Forge Gore stops repeating Wyrm Coil and Stoop (90x60 heavy
 *    blows with 400 ms recovery) and becomes a slow overhead anvil blow (damage 25 -> 30, cooldown 1500 -> 2000 ms, recovery 400 -> 600 ms, box 90x60 -> 70x80);
 *    Molten Hide is unchanged. Also Kindrel's Ember Bite recovery 150 -> 160 ms (tick-neutral: 8 ticks either way). Release set stays empty. Win rates move for
 *    Brazgor and Kindrel only (full roster, level 3: 1v1 46.5 and 46.2, 2v2 47.3 and 48.5 percent, so no life retune).
 *    Re-record reason: a recorded Arcade match with Brazgor or Kindrel changes; every other golden changes only the simVersion header.
 * 92: Arcade only (Classic hashes unchanged). Roster-24 step S for Ouroth, the kit de-dupe: Wyrm Coil stays the only grab-throw but its box is 90x60 -> 80x70
 *    (no longer the Stoop footprint); Scorch Breath stops being a third wide sweep next to Kelp Lash and Tentacle Lash (box 130x50 -> 110x70, damage and cooldown
 *    unchanged). Same bump: Abyss Flash recovery 250 -> 240 ms (13 -> 12 ticks); Hoof Crash, Kelp Lash and Bristle Stomp stay 250 ms
 *    (250 -> 240 ms for Bristle Stomp pushed Durrok out of band, 55.7 percent). Kindrel's Ember Bite 160 ms is tick-neutral (8 ticks either way). Release set stays empty.
 *    Win rates: see ideas/done/roster24-ouroth.md.
 *    Re-record reason: a recorded Arcade match with Ouroth or Glimmaw changes; every other golden changes only the simVersion header.
 * 93: Arcade only (Classic hashes unchanged). Roster-24 step S for Hyalia: the kit is already unique (no other ability shares kind, box and damage with
 *    Stinging Filament or Bell Pulse), so only a life retune: Hyalia maxHealth 95 -> 99 (95 gave 42.1 percent 1v1; 105 gave 55.4; 102 gave 54.1 1v1 but 57.4 2v2).
 *    Win rates at 99 (full roster, level 3): 1v1 49.2, 2v2 53.1 percent. Release set stays empty. See ideas/done/roster24-hyalia.md.
 *    Re-record reason: a recorded Arcade match with Hyalia changes; every other golden changes only the simVersion header.
 * 94: Arcade 2v2/3v3 only (Classic and Arcade 1v1 hashes unchanged). Roster-24 step S for Vortigal: the kit is already unique (no other ability shares kind,
 *    box and damage with Stoop or Talon Rake), so only a 2v2 life retune: ARCADE_2V2_LIFE_PM vortigal 665 -> 740 (665 gave 41.6 percent in 2v2).
 *    Win rates (full roster, level 3): 1v1 51.9 (unchanged), 2v2 49.0 percent. Release set stays empty. See ideas/done/roster24-vortigal.md.
 *    Re-record reason: a recorded Arcade 2v2 match with Vortigal changes; every other golden changes only the simVersion header.
 * 95: Roster-24 step S for Kindrel, no sim rule or data change: the kit is already unique (Ember Bite and Cinder Spray share no kind, box and damage with any
 *    other ability; the Ember Bite light-strength override and the omni AI rule for Cinder Spray already exist from 90), so no life retune (1v1 45.9, 2v2 46.7 percent,
 *    full roster, level 3, both in the 45-55 band). Release set stays empty.
 *    Re-record reason: version bump only; every golden changes only the simVersion header.
 * 96: Roster-24 step S for Brazgor, no sim rule or data change: the kit is already unique (Forge Gore was de-duped from Wyrm Coil and Stoop at 91 and shares no kind,
 *    box and damage with any other ability; Molten Hide is the only thorns ability; the heavy hit-strength override for Forge Gore exists from 73), so no life retune
 *    (1v1 45.7, 2v2 46.0 percent, full roster, level 3, both in the 45-55 band). The Pyre Totem ally no-flinch zone is out of scope (a new zone system, slot 3, later).
 *    Release set stays empty.
 *    Re-record reason: version bump only; every golden changes only the simVersion header.
 * 97: Easy Arcade AI opening grace (QA r110 #12), AI only (precedent 55), no sim rule or data change: Easy drops its attack, charge, trap, weather, elemental
 *    and super bits for 175 ticks after each round's FIGHT; a hit on the AI hero ends it early. New agent memory slot `openAt`; Normal and Hard commands are unchanged.
 *    Re-record reason: version bump only; every golden changes only the simVersion header (goldens and balance baselines run Normal).
 * 98: Arcade only (Classic hashes unchanged). Stun immunity (qa-r109 #2 stun lock): after any stun ends (natural end or cap recovery) the victim cannot be
 *    re-stunned for STUN_IMMUNE_TICKS = 20 game ticks; damage and knockback still apply; parry, guard break and supers keep their stun. No new state (read from stunUntil).
 *    Re-record reason: Arcade goldens and the balance baseline change (SIM_VERSION 98 stun immunity).
 * 99: Arcade only (Classic hashes unchanged). Data-only retune of six ARCADE_RACE_NUMBERS rows (fiara, pax, wispera, treenoc, rokcore, sindarosa) after the v98 stun immunity moved wins from ranged to melee.
 *    Re-record reason: Arcade goldens and the balance baseline change (SIM_VERSION 99 life/damage retune).
 * 100: Arcade only (Classic hashes unchanged). Data-only retune of three ARCADE_2V2_LIFE_PM rows (pax 660 -> 675, wispera 650 -> 690, echo 650 -> 680); 1v1 untouched.
 *    Re-record reason: Arcade goldens and the 2v2 balance baseline change (SIM_VERSION 100 2v2 life retune).
 * 101: Arcade only (Classic hashes unchanged). Data-only second 2v2 life retune: six ARCADE_2V2_LIFE_PM rows (treenoc 695->785, ishimi 670->630, curomo 740->700, echo 680->710, wispera 690->710, sindarosa 800->830).
 *    Re-record reason: Arcade goldens and the 2v2 balance baseline change (SIM_VERSION 101 2v2 life retune 2).
 * 102: Arcade only (Classic hashes unchanged). Data-only hidden-hero 2v2 life retune: eight ARCADE_2V2_LIFE_PM rows (kindrel 725->755, nykra 740->655, quarrak 725->675, brazgor 460->490, durrok 590->625, zephra 760->830, abyssor 430->475, vortigal 740->650); released races untouched.
 *    Re-record reason: roster-24 2v2 life retune from the v101 full-roster tournament (only the arcade-roster24 goldens change hash).
 * 103: Arcade only (Classic hashes unchanged). Data-only third hidden-hero 2v2 life retune from the v102 random-partner pass (`snag-trap-teams.mts partners 2 16 --roster full`): kindrel 755->710, abyssor 475->550.
 *    Re-record reason: roster-24 2v2 life retune round 3 (only arcade goldens that field kindrel or abyssor change hash).
 * 104: Arcade only (Classic hashes unchanged). Data-only shorter juggle stun (qa-r109 #2): JUGGLE_STUN_STEP 2->6, COMBO_STUN_CAP_TICKS 150->120 (first-hit stun unchanged).
 *    Re-record reason: every Arcade stun chain is shorter, so Arcade goldens and both Arcade balance baselines change.
 * 105: Arcade only (Classic hashes unchanged); AI only (precedent 55, 97): Easy waits ARCADE_AI_EASY_READY_DELAY (55) wanting ticks, counted after the opening grace, before pressing a primary or secondary slot. New agent memory slots want0/want1. Normal and Hard commands unchanged.
 *    Re-record reason: Easy AI commands change (Easy mirror per-side damage by tick 400 56.9 -> 22.8, measurement); recorded goldens change only the simVersion header (they run Normal or no scripted Arcade Easy); balance baselines (aiLevel 3) do not move.
 * 106: Arcade 2v2 only (Classic and Arcade 1v1 hashes unchanged). Data-only `ARCADE_2V2_LIFE_PM` retune from the full-roster random-partner pass (`snag-trap-teams.mts partners 2 16 --roster full`): sindarosa 830 -> 785 (62.2 -> 56.3 percent), abyssor 550 -> 590 (44.5 -> 52.7 percent); measurements, docs/BALANCE.md.
 *    Re-record reason: Arcade 2v2 goldens and the Arcade 2v2 balance baseline change (sindarosa, abyssor life); other goldens change only the simVersion header.
 * 107: Arcade only (Classic hashes unchanged); Hard AI only (precedent 85, 105): footsies (`arcade-footsies.ts`): committed steps (no reversal within 8 ticks), whiff punish of a recovering foe that is not stunned and in no combo, ranged close-in to 620 px.
 *    Re-record reason: Hard AI commands change; recorded goldens change only the simVersion header (they run Normal or no scripted AI) and the balance baselines (Normal) do not move.
 * 108: Arcade only (Classic hashes unchanged). Data-only 1v1 life re-fit after the v104 stun change moved 1v1 wins from melee to ranged: ARCADE_RACE_NUMBERS hpPm pax 4351 -> 4540, echo 6750 -> 7250, treenoc 5998 -> 6540, lavax 4000 -> 3680; ARCADE_2V2_LIFE_PM compensated (pax 675 -> 647, echo 710 -> 661, treenoc 785 -> 720, lavax 804 -> 874) so 2v2/3v3 team life is bit-identical (v86 method); numbers in docs/BALANCE.md. Re-record reason: Arcade 1v1 goldens (arcade-1v1, arcade-run) and arcade-baseline.json change; other goldens change only the simVersion header; arcade-2v2-baseline.json and baseline.json do not move.
 * 109: Arcade 2v2 and 3v3 only (Classic and Arcade 1v1 hashes unchanged). Data-only `ARCADE_2V2_LIFE_PM` retune from the full-roster random-partner pass at 108 (`snag-trap-teams.mts partners 2 16 --roster full`): fiara 730 -> 682, morblass 865 -> 810, echo 661 -> 700, nykra 655 -> 692, durrok 625 -> 675 (-6.6, -6.4, +5.9, +5.7, +8.0 percent each); measurements, docs/BALANCE.md.
 *    Re-record reason: goldens with a moved race in a 2- or 3-hero Arcade roster and arcade-2v2-baseline.json change content; every other golden changes only the simVersion header.
 * 110: Arcade only (Classic hashes unchanged). Data-only 1v1 life re-fit of three hidden roster-24 heroes from the full-roster pass at 109 (seeds 1 and 41): ARCADE_RACE_NUMBERS hpPm brazgor 4688 -> 4478, durrok 4689 -> 4892, quarrak 3365 -> 3515; ARCADE_2V2_LIFE_PM brazgor 490 -> 513, durrok 675 -> 647 (team life kept); quarrak 2v2 675 kept, so its 2v2/3v3 team life rises 2271 -> 2372 (the BALANCE.md pre-checked 675 -> 705 row); measurements, docs/BALANCE.md.
 *    Re-record reason: Arcade goldens with brazgor, durrok or quarrak change content (arcade-roster24-b1 and any 1v1/2v2 using them) and arcade-full-baseline.json (plus arcade-2v2-baseline.json if quarrak is in it); every other golden changes only the simVersion header.
 * 111: Arcade only (Classic hashes unchanged). Data-only damage re-fit of three legacy ranged heroes (balance-24 round R3): ARCADE_RACE_NUMBERS damagePm morblass 1120 -> 1092, cyclonius 1100 -> 1072, lavax 870 -> 848 (-2.5 percent each; hpPm and 2v2 life untouched); measurements, docs/BALANCE.md.
 *    Re-record reason: every Arcade golden with morblass, cyclonius or lavax changes content (arcade-1v1 lavax v pax, arcade-run) plus arcade-baseline.json, arcade-2v2-baseline.json and arcade-full-baseline.json; Classic goldens and baseline.json change only the header.
 * 112: Arcade only (Classic hashes unchanged). Data-only 1v1 life re-fit of three legacy melee heroes (balance-24 round R4): ARCADE_RACE_NUMBERS hpPm wispera 6833 -> 7041 (+3.04 percent, the closest integer pair to +3 percent), echo 7250 -> 7464, pax 4540 -> 4677 (+3 percent each); ARCADE_2V2_LIFE_PM compensated (wispera 710 -> 689, echo 700 -> 680, pax 647 -> 628) so 2v2/3v3 team life is bit-identical (v86 method); measurements, docs/BALANCE.md.
 *    Re-record reason: Arcade 1v1 goldens with wispera, echo or pax change content (arcade-1v1 lavax v pax, arcade-run) plus arcade-baseline.json and arcade-full-baseline.json; arcade-2v2-baseline.json and baseline.json do not move; other goldens change only the simVersion header.
 * 113: Arcade only (Classic hashes unchanged). Data-only 1v1 life cut of two hidden roster-24 heroes that measured over the 60 percent release limit (Arcade 1v1, released roster plus the hero): ARCADE_RACE_NUMBERS hpPm brazgor 4478 -> 4030 (65.4% -> 52.6%), ouroth 6419 -> 6031 (64.0% -> 54.0%); ARCADE_2V2_LIFE_PM compensated (brazgor 513 -> 570, ouroth 590 -> 628) so 2v2/3v3 team life is bit-identical (v86 method); measurements, docs/BALANCE.md.
 *    Re-record reason: a balance change alters Arcade 1v1 hashes for these two heroes; goldens change only the simVersion header (no golden plays them in 1v1; the 2v2 roster24-b2/b3 goldens keep identical life) and arcade-full-baseline.json changes content.
 * 114: Arcade only (Classic hashes unchanged). Data-only outlier re-fit from the 16-seed balance-24 pass (round R5): ARCADE_RACE_NUMBERS hpPm sindarosa 3001 -> 2806 (-6.5 percent; 2v2 785 kept so 3v3 2355 -> 2202, 2v2 3061 -> 2862, also lowering the abyssor-led 2v2 team), fiara 4508 -> 4235 (-6.06 percent; ARCADE_2V2_LIFE_PM 682 -> 726 so team life 3074 is bit-identical, v86 method), curomo 5420 -> 5880 (+8.49 percent; 2v2 700 kept: 3v3 3794 -> 4116, 2v2 4932 -> 5350); damagePm treenoc 1139 -> 1253 (+10.0 percent, not supers); measurements, docs/BALANCE.md.
 *    Re-record reason: Arcade goldens with sindarosa, fiara, curomo or treenoc change content (arcade-moves, -weather, -tag, -tag3, -traps, -elemental, -cc, -ot, -run) plus arcade-baseline.json, arcade-full-baseline.json and arcade-2v2-baseline.json; arcade-1v1, arcade-roster24-b1/b2/b3 and the Classic goldens change only the simVersion header; baseline.json does not move. Test data re-seeded: arcade-wall.test.ts seed 3 (10th-percentile gap 166 px after the sindarosa life change, no overlap) replaced by seed 7 (201 px); thresholds unchanged.
 * 115: Arcade only (Classic hashes unchanged). Data-only retune from the 16-seed all-24 balance-24 measurement (round R6): ARCADE_2V2_LIFE_PM abyssor 590 -> 560 (-5.1 percent; abyssor-led 2v2 63.0%; 1v1 unchanged, 3v3 3367 -> 3195, 2v2 4377 -> 4153); ARCADE_RACE_NUMBERS hpPm brazgor 4030 -> 4151 (+3.0 percent at every size, 2v2 570 kept: 3v3 2297 -> 2366, 2v2 2986 -> 3075; 1v1 40.5%); measurements, docs/BALANCE.md.
 *    Re-record reason: R6 abyssor 2v2 trim and brazgor buff change Arcade goldens with those heroes (arcade-roster24-b2/b3) plus arcade-full-baseline.json and arcade-2v2-baseline.json (arcade-baseline.json if the released 1v1 roster field is affected); other goldens change only the simVersion header; baseline.json does not move.
 * 116: Arcade only (Classic hashes unchanged). ARCADE_2V2_LIFE_PM treenoc 720 -> 695 (-3.47 percent), kindrel 710 -> 730 (+2.82 percent); 1v1 unchanged; 3v3 lives treenoc 4708 -> 4545, kindrel 4345 -> 4467; 2v2 treenoc 6120 -> 5908, kindrel 5648 -> 5807. Cyclonius left at 810 (gate not met: 32-seed mean .569 <= .58).
 *    Re-record reason: 2v2 life retune, arcade-2v2 baseline + goldens; Classic and Arcade 1v1 unchanged (SIM_VERSION 116 R7).
 * 117: Arcade only (Classic hashes unchanged). Stun nerf: HIT_STUN_TICKS 32/38/44/48 -> 12/16/20/26, JUGGLE_STUN_STEP 6 -> 4, JUGGLE_LIMIT 5 -> 3, COMBO_STUN_CAP_TICKS 120 -> 72, STUN_IMMUNE_TICKS 20 -> 30 (supers ignore the juggle limit and the cap); only tornado (45), ice-blast (40) and wyrm-coil (24) keep a real stun, with cooldowns 350/350/175; Snag stun 20 -> 12, charge 26 -> 16, spike 50 -> 36, guard break 60 -> 45, abyssal-pull 12 -> 6, stinging-filament override dropped, super rootTicks halved, CC daze 50 / iced 30 / down 30.
 *    Re-record reason: owner 2026-11-25 "stuns are overpowered": every Arcade golden and the arcade baselines (arcade-baseline, arcade-full, arcade-2v2) change; Classic goldens change only the simVersion header; baseline.json does not move (SIM_VERSION 117).
 * 118: Arcade only (Classic hashes unchanged). Super hits obey SUPER_COMBO_STUN_CAP_TICKS 80 (the v117 `!sup` cap exemption let three supers chain a 135-tick stun run; overlapping super chains are now capped at 80 game ticks, but a gap at stun expiry remains: a super landing on the expiry tick starts a new combo, 2v2 longest run 147) and the R8 race-number retune after the v117 stun nerf: ARCADE_RACE_NUMBERS life/damage (brazgor, nykra, ouroth, kindrel, echo up; morblass, cyclonius, hyalia, zephra, rokcore, sindarosa, glimmaw down) and ARCADE_2V2_LIFE_PM re-fit; standard seeds 1v1 37.5-63.0%, 2v2 42.4-58.4%.
 *    Re-record reason: super hits obey SUPER_COMBO_STUN_CAP_TICKS 80 (caps overlapping super chains at 80 game ticks, after v117's `!sup` cap exemption let three supers chain a 135 game tick run; a gap at stun expiry remains: 1v1 longest run 79, 2v2 147) and the R8 race-number retune after the v117 stun nerf; Arcade baselines and goldens re-recorded because Arcade behaviour changed on purpose; Classic unchanged.
 * 119: Arcade only (Classic hashes unchanged). Super-stun seam fix: a super hit that would pass SUPER_COMBO_STUN_CAP_TICKS 80 is clamped to the room left (it recovers only at room 0), and a stun that expires keeps its budget as -comboStunTotal so a super landing within STUN_IMMUNE_TICKS of the expiry continues the chain instead of starting a fresh one (v118 left 2v2 longest unbroken run at 147); a super root right after its own hit recovered the victim no longer restarts a stun. Measured (released roster, 2 seeds): 1v1 longest run 79 -> 79, 2v2 147 -> 79 game ticks, lockShare 0.1765 -> 0.1759 and 0.1059 -> 0.1063, supersPerMatch 6.839 -> 6.801 and 19.587 -> 19.394.
 *    Re-record reason: closes the two v118 super-stun gaps (plain combo into a rooting super tripping stunCap; super restarting the budget on the expiry tick); Arcade baselines and goldens re-recorded because Arcade behaviour changed on purpose; Classic goldens change only in the simVersion header.
 * 120: Arcade only (Classic hashes unchanged). 1v1 life retune after the v117/v118 stun nerf: 17 ARCADE_RACE_NUMBERS hpPm rows (melee-vs-ranged gap .402 at v119) with exact ARCADE_2V2_LIFE_PM offsets, so 2v2/3v3 team life is bit-identical (pinned by arcade-numbers-team-life.test.ts); damagePm untouched. hpPm old -> new: cyclonius 5264 -> 4896, treenoc 6540 -> 6282 (2v2 733 -> 763), hyalia 7334 -> 6969, rokcore 1881 -> 1787, echo 7800 -> 8269, brazgor 5600 -> 5942, ishimi 5400 -> 5668, curomo 5880 -> 6233, vortigal 6110 -> 6598, nykra 5788 -> 6250, quarrak 3515 -> 3796, ouroth 6650 -> 7312, kindrel 6680 -> 7487, durrok 4892 -> 5532, wispera 7041 -> 8028, pax 4677 -> 5380. Morblass is unchanged (3600/842: -8% moved it only -0.8 pp in M1); treenoc is 6282/763 (6083/788 overshot to .427).
 *    Re-record reason: v117/v118 stun nerf left 18 of 24 heroes outside 45-55 and melee-vs-ranged at .402; 17 hpPm rows retuned, 2v2/3v3 team life bit-identical; Classic unchanged. Arcade goldens (header only for team goldens) and arcade-baseline/arcade-full-baseline are re-recorded; Classic goldens change only the simVersion header.
 * 121: Arcade only (Classic hashes unchanged). Hard AI melee wall hold adds a per-hero drawn-overhang allowance (CHARACTER_DRAWN_EXTRA_PX, 12 melee rows; Hard AI only; observation drawnExtra).
 *    Re-record reason: Hard AI melee wall hold now adds a per-hero drawn-overhang allowance (Arcade only, Hard AI only; Classic bit-identical; Normal-level baselines unchanged: balance:compare +0.0 pp for all 24 races); goldens re-recorded for the simVersion header.
 * 122: Arcade only (Classic hashes unchanged). Morblass-only Arcade super scale: ARCADE_SUPER_PM morblass 800 (Hailstorm wave damage x0.8).
 *    Re-record reason: morblass-only Arcade super scale (Hailstorm wave damage x0.8; the unscaled super is about half its damage; life and damagePm are weak levers); Classic bit-identical; goldens that include a morblass super and the Arcade 1v1/full-roster/2v2 baselines re-recorded because Arcade behaviour changed on purpose.
 * 123: Arcade only (Classic hashes unchanged). Weather side effects: a projectile spawned under Sandstorm flies at SANDSTORM_SHOT_SPEED_PM 900 of its speed; every knockback set under Gale is GALE_KNOCKBACK_PM 1100 of its speed, before the size weight. Both teams. The unread weather effects table and its switch are removed.
 *    Re-record reason: v123: Sandstorm shots 900 pm, Gale knockback 1100 pm (weather-secondary-effects); Classic bit-identical; goldens with a Sandstorm or Gale window and the Arcade 1v1/full-roster/2v2 baselines re-recorded because Arcade behaviour changed on purpose.
 * 124: Arcade only (Classic hashes unchanged). Stun nerf, levers 1-2 of ideas/done/stun-overpowered-retune-sim.md: a Snag lands no root (`snag` guarded) on a victim stunned or in STUN_IMMUNE_TICKS after a stun whose |comboStunTotal| is above SNAG_REFUSE_STUN_TICKS 36; COMBO_STUN_CAP_TICKS 72 -> 60, SUPER_COMBO_STUN_CAP_TICKS 80 -> 66.
 *    Measured (tools/sim/control-streaks.mts 24 120 0, 1584 matches per level, before -> after): Normal (level 3) streaks over 120 wall ticks 1061 -> 913, longest game streak with Snag 130 -> 124, without Snag 79 -> 65, mean game 69.4 -> 61.4; Hard (level 5) 1324 -> 1278, with Snag 148 -> 118, without 79 -> 65, mean game 68.9 -> 62.3. The 96 target with Snag is not met at Normal (the Snag lands first, a hit then stuns the rooted fighter: counting root ticks into comboStunTotal is the next lever). balance:compare 1v1 race spread 46.2-56.3 % (max move treenoc +2.8pp, hyalia -2.7pp), melee vs ranged 47.9 -> 48.5 %; 2v2 (8 seeds, noisy) spread now 37.0-64.9 % (morblass 37.0, glimmaw 64.9; five races moved over 5pp: abyssor +6.5, brazgor +5.4, ishimi -5.5, morblass -5.9, treenoc -6.5), outside the 42.4-58.4 target, so a 2v2 life re-fit is owed.
 *    Re-record reason: stun nerf after owner report 2026-11-28 (stun is overpowered: Snag after stun and the combo stun caps); Classic bit-identical; Arcade goldens and the Arcade 1v1/full-roster/2v2 baselines re-recorded because Arcade behaviour changed on purpose.
 * 125: Arcade only (Classic hashes unchanged). A Run Away starts invulnerable: `startRun` sets `invulnUntil` to max(current, now + RUN_INVULN_TICKS 6) when the run is away; Run Towards gets nothing.
 *    Re-record reason: Run Away starts invulnerable (QA r110 #3); Classic bit-identical; Arcade goldens and baselines that press Run re-recorded because Arcade behaviour changed on purpose.
 * 126: Arcade only (Classic hashes unchanged). Hero push-apart (QA r3, FUN-DESIGN 2.3b): in the movement slot, after both fighters moved, overlapping fighters each slide min(PUSH_APART_PX 2, ceil(overlap / 2)) px apart along the axis with the smaller overlap (equal centres: team 0 left/up, team 1 right/down); a wall- or rock-held fighter passes its share to the other; skipped while either dashes or charges.
 *    Re-record reason: overlapping fighters are pushed apart by PUSH_APART_PX per game tick in the movement slot (QA r3); Classic bit-identical; Arcade goldens and the Arcade 1v1/full-roster/2v2 baselines re-recorded because Arcade behaviour changed on purpose.
 * 127: Arcade only (Classic hashes unchanged). 1v1 life retune after the v126 push-apart: 12 `hpPm` rows in ARCADE_RACE_NUMBERS (nykra 6250 -> 7502, durrok 5532 -> 6528, curomo 6233 -> 7172, treenoc 6282 -> 6789, kindrel 7487 -> 8011, abyssor 5707 -> 6109, wispera 8028 -> 8347, vortigal 6598 -> 6860, ouroth 7312 -> 7600, pax 5380 -> 4953, brazgor 5942 -> 5348, glimmaw 7200 -> 6335) with exact ARCADE_2V2_LIFE_PM offsets, so 2v2/3v3 team life is bit-identical.
 *    Re-record reason: v126 hero push-apart moved Arcade 1v1 (8 heroes outside 40-60, melee-vs-ranged cross .389 < .42); 12 hpPm rows with exact 2v2 offsets, 2v2/3v3 team life bit-identical; Classic unchanged. Arcade 1v1/run goldens and the Arcade 1v1/full-roster baselines re-recorded because Arcade behaviour changed on purpose.
 * 128: Arcade only (Classic hashes unchanged). A Fire Bomb or Spike hit takes `min(damagePm, TRAP_PM_CAP 1540)` of the owner race's damagePm (hit.ts, data/arcade-traps.ts); Umbrel (2032) is the only fire or earth owner above it (Kindrel 1537, Fiara 1470 unchanged). Umbrel Spike 36.6 -> 27.7 base (-24%).
 *    Measured (tools/sim/trap-ablation/trapstats.mts, TRAP_ROSTER=full, 8 seeds, 2208 matches per level, before): Umbrel trap damage share 15.1% at Normal (next owner Ouroth 7.3%) and 14.4% at Hard (next Fiara 8.1%), ratios 2.07 and 1.78 (go-threshold 1.75).
 *    Re-record reason: Umbrel spike-trap outlier: trap hits use min(damagePm, TRAP_PM_CAP 1540); Classic bit-identical; Arcade goldens and the Arcade 1v1/full-roster/2v2 baselines re-recorded because Arcade behaviour changed on purpose.
 * 129: Arcade only (Classic hashes unchanged). Hard AI no longer steps apart from an overlapped foe once the fight is stale (quiet >= ARCADE_AI_STALE_TICKS), and the stale step-apart is Easy/Normal only; nykra (70 px reach) vs vortigal at Hard dithered at the touching edge and never attacked (ideas/done/ai-hard-stalemate-findings.md).
 *    Re-record reason: Hard AI stale-fight step-apart removed so short-reach melee heroes can connect (nykra vs vortigal stalemate 4 of 8 seeds); Classic bit-identical; Arcade goldens and baselines that reach a stale Hard fight re-recorded because Arcade behaviour changed on purpose.
 * 130: Arcade only (Classic hashes unchanged). Hard AI wallHold steps apart from an overlapped foe in the open field too (it only did near a side wall), stunned or rooted foe included (ai-stunned-overlap-open-field).
 *    Re-record reason: Hard AI open-field step-apart changes Hard AI output (Arcade only, Normal and Easy untouched, Classic bit-identical); Arcade goldens with a Hard AI and the Arcade baselines re-recorded because Arcade behaviour changed on purpose.
 * 131: Arcade only (Classic hashes unchanged). Eternal Void (Tour boss) life retune: ARCADE_RACE_NUMBERS['eternal-void'] hpPm 580 -> 775 (damage 1000 unchanged); the boss is not in any tournament roster.
 *    Measured (tools/sim/boss-probe.ts 24 <hpPm>, lone Void, 96 matches per cell, hero wins Easy/Normal/Hard): 580 46/84/98%; 700 28/71/97%; 775 20/47/94%; 850 13/41/95%; measured on main v130. Target: Normal lone 40-50%.
 *    Re-record reason: Eternal Void hpPm 580 -> 775 (boss was too weak on Normal at 84% after the v86-v128 drift); Classic and every tournament roster bit-identical; every golden changes only its simVersion header (no golden fights the Void).
 * 132: Arcade only (Classic hashes unchanged). 2v2 life re-fit after the v124 stun retune and the v126 push-apart: 10 `ARCADE_2V2_LIFE_PM` rows (morblass 842 -> 960, umbrel 660 -> 720, kindrel 642 -> 660, quarrak 625 -> 640, wispera 555 -> 570, durrok 472 -> 490, glimmaw 682 -> 650, abyssor 453 -> 420, lavax 826 -> 780, pax 593 -> 580). 1v1 `hpPm` and damage untouched (1v1 bit-identical); 3v3 life reads the same table, so those 10 heroes' 3v3 life moves with it.
 *    Measured (TTE_MODS what-if, 16 seeds, 2v2 released roster): before 39.7 (morblass) to 60.7 (glimmaw); round 1 42.9 to 61.7 (wispera overshot); round 2 (these values) 42.4 (sindarosa) to 57.6 (wispera).
 *    Re-record reason: 2v2 life re-fit after stun retune (the 2v2 spread was outside .424-.584); Classic bit-identical; Arcade goldens that run a 2v2 or 3v3 roster of a moved hero and the Arcade 2v2 baseline re-recorded because Arcade behaviour changed on purpose.
 * 134: Arcade only (Classic hashes unchanged). Earth-stage rock cover for the Fire Bomb (area-blast-terrain-hit-event): a bomb whose centre-to-foe line crosses a rock (owner not an earth hero, bomb centre not inside a rock) hits nothing and emits blastBlocked {x, y} (new event kind 86); no new state. A super-band clip was built and dropped: it moved 2v2 hyalia -5.5pp (over the 5.0pp tolerance), the bomb-only rule moved no hero over 0.6pp in 2v2 and none over 1.4pp in 1v1 (treenoc 40.2 -> 41.6).
 *    Re-record reason: Arcade goldens and baselines that plant a Fire Bomb on an earth stage change because Arcade behaviour changed on purpose; Classic bit-identical; every golden changes its simVersion header.
 * 135: Arcade only (Classic hashes unchanged). 3v3 race-spread retune: new per-race `ARCADE_3V3_LIFE_ADJ_PM` (team size 3 only, per mille on top of `ARCADE_2V2_LIFE_PM`: fiara 1120, pax 1060, lavax 1050, wispera 1050, sindarosa 1040, ishimi 960, curomo 940, rokcore 880; other races 1000). 1v1 and 2v2 life are bit-identical (`ARCADE_2V2_LIFE_PM` untouched, no flat 3v3 scale).
 *    Measured (fun:gates teamSize 3, 16 seeds, seed 1, legacy 12): race win rate before .290 (fiara) to .761 (rokcore), after .432 (sindarosa) to .602 (rokcore); round median 68.3 -> 68.8 s, time-over rate 0.023 -> 0.031.
 *    Re-record reason: 3v3 race spread .290-.761 narrowed to .432-.602 on purpose; Classic, Arcade 1v1 and 2v2 unchanged (balance:compare for 1v1, --roster full and --team-size 2 prove it); Arcade goldens that run a 3v3 roster of an adjusted hero change hashes, the rest only the simVersion header.
 * 136: Arcade only (Classic hashes unchanged). Support slice A (ideas/done/support-partner-target-helper-slice-a.md): the Arcade team block gains `supportReadyAt` (ARCADE_T 25 -> 26), the per-team support cooldown pool; `partnerId` and `startSupport` exist but no ability uses them yet, so behaviour is unchanged. 
 *    Re-record reason: the Arcade state layout grew by one int per team, so Arcade state hashes and goldens change; Classic goldens change only in the simVersion header.
 * 138: Arcade only (Classic hashes unchanged). Support slice D (ideas/done/support-partner-cleanse.md): the active hero cleanses the bench partner (`Cmd.cleanse` with `Cmd.down` held while a living partner exists) with the shared cleanse helpers, a SUPPORT_CAST_TICKS (20) vulnerable cast (`isFree` false), cooldown shared with the common Cleanse (caster `cleanseReadyAt` plus the slice A support pool); the `cleanse` event gains `target`. The Arcade entity block gains `supportCastUntil` (ARCADE_E 27 -> 28). Statuses keep ticking on a benched hero (absolute game ticks; the over-time pass visits every live entity). 137 is taken by an in-flight branch.
 *    Re-record reason: the Arcade state layout grew by one int per entity, so Arcade state hashes and goldens change; behaviour without the down+cleanse chord is otherwise unchanged; Classic goldens change only in the simVersion header.
 * 142: Arcade only (Classic hashes unchanged). Support slice B (ideas/done/support-bench-heal-slice.md): the elemental press with `Cmd.down` held, while a living bench partner exists, heals the partner (SUPPORT_HEAL_PM 250 of max HP, halved above 70% HP, venom-scaled, clamped to `restCap`, plus mending with withOverTime) on the shared support pool (400 ticks) with the SUPPORT_CAST_TICKS vulnerable cast, instead of the self elemental ability; emits `otPulse`. No state layout change. 139-141 are taken or in flight.
 *    Re-record reason: behaviour changes only with the down+elemental chord on a team with a bench partner; goldens that press it (if any) change, the rest only the simVersion header.
 * 143: Arcade only (Classic hashes unchanged). Support slice C (ideas/done/support-entry-boost-slice.md): a partner Cleanse arms the bench partner with an entry boost (`ArcadeE.entryBoostUntil`, ARCADE_E 28 -> 29, expires ENTRY_BOOST_EXPIRE_TICKS = 500 after the cast); the tag entrance consumes it for ENTRY_BOOST_SHIELD_TICKS (30) extra invulnerability and `tagIn` gains `boost`. Shield is the only kind so far. Stacked on 142 (bench heal).
 *    Re-record reason: the Arcade state layout grew by one int per entity, so Arcade state hashes and goldens change; ArcadeE grew by one int on top of bench heal (142); Classic goldens change only in the simVersion header.
 * 148: Arcade only (Classic hashes unchanged). Support HUD events slice (ideas/done/support-bench-hud-events-slice.md): the partner Cleanse event gains `boost` 1 (the entry boost it armed on `target`), so the bench HUD can place a boost marker.
 *    Re-record reason: the event payload gained a field, so Arcade event hashes and any replay recording events change; state and behaviour are untouched.
 * 149: Arcade only (Classic hashes unchanged). Local Versus start placement: `ARCADE_SPAWN_INSET` 160 -> 320, so fighters start at x 640 and 1200 (480 px between the hero boxes, was 880) and the first exchange comes sooner (a headless playthrough showed 800 ms of movement and 6 attacks leaving both at 100%).
 *    Re-record reason: start positions moved on purpose, so Arcade goldens and baselines (round reset and terrain spawn keep-clear use the same spots) change.
 * 150: Arcade only (Classic hashes unchanged). Roll to cross (ideas/done/mvc-roll-cross-slice.md): a dash pressed with a held direction toward a foe within ROLL_TRIGGER_PX is a roll that lands ROLL_LAND_PX behind the foe (no i-frames, no attack cancel, ROLL_RECOVERY_TICKS rest, ROLL_COOLDOWN_TICKS cooldown). The Arcade entity block gains `rollMark` (ARCADE_E 29 -> 30); no new events. Shipped OFF (ROLL_ENABLED false, NO-GO: balance:compare moved 2-3 heroes past tolerance in 1v1 and 6-7 in 2v2 at cooldown 70/recovery 14 and 120/22, and the 2v2 baseline already fails with the roll off), so behaviour equals 148 apart from the layout.
 *    Re-record reason: the Arcade state layout grew by one int per entity and so Arcade state hashes and goldens change (behaviour is unchanged while the roll is off, so the balance baselines stay); Classic goldens change only in the simVersion header.
 * (Unnumbered, dark: summon-moth-chase-burst-slice. No bump: with `withSummons` off nothing changes. A fire hero plants the Ember Moth, kind 5, that chases and bursts; go-live bumps SIM_VERSION in a later slice.)
 * 151: Arcade only (Classic hashes unchanged). Element gems go live (ideas/done/element-gems-golive-slice.md): `GEMS_ON` (core and app) and `GEM_GUIDE_LIVE` flip to true, so Arcade matches spawn gems and carry the gem block. 144-150 are taken.
 *    Re-record reason (gem power-up numbers tuned in data/gems.ts): the Arcade match now creates the gem block and spawns gems, so Arcade state hashes, goldens and balance baselines change; Classic goldens change only in the simVersion header.
 * 152: Arcade only (Classic hashes unchanged). Ouroth Wyrm Coil dead zone: ability data `fromCentre` (melee.ts `centreBox`) starts the grab box at the caster's centre line (E: x+cw/2 .. x+cw/2+cw/2+w) so a foe overlapping the 200 px body is caught; the grab throw (`displaceVictim`) runs along the cast aim instead of the centre-to-centre direction.
 *    Re-record reason: Ouroth grab dead zone fixed (ideas/done/qa-hero-ouroth-wyrm-coil-overlap-deadzone.md); Arcade behaviour changed on purpose; Classic bit-identical; Arcade goldens with a Wyrm Coil and the Arcade baselines re-recorded.
 * 153: Arcade only; Hard AI only (Classic hashes unchanged). Wall hold slice (ideas/done/wall-hold-stale-gate-durrok-slice.md): the Hard melee wall hold (`wallHoldStep`) stays on past the 8 s ARCADE_AI_STALE_TICKS gate for ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS (1200) ticks without an HP change (an idle pinned foe never changes hp); an unbounded hold re-created the nykra vs vortigal clinch stalemate (tests/repo/ai-hard-stalemate-edge-dither.test.ts); ranged heroes keep the 8 s gate.
 *    Re-record reason: Hard AI movement changes (SIM 153 on top of Ouroth 152), so Arcade goldens and the arcade-full baseline change; arcade-baseline and arcade-2v2 do not move.
 * 154: Arcade only (Classic hashes unchanged). Weather effects go live (ideas/done/weather-effects-golive-flip.md): `WEATHER_EFFECTS_ENABLED` true and Arcade matches (arcadeSetup, demoMatch, sim tools, Arcade goldens) set `withWeather`, so the ambient weather block runs, rain trims burning (with withOverTime) and wind drifts projectiles one pixel every 5 ticks.
 *    Re-record reason: Arcade behaviour changes on purpose (wind drift) and the weather block joins the Arcade state hash, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (arcade 1v1 all 24 heroes 41.3-57.9%, 2v2 max move 3.8pp).
 * 155: Arcade only (Classic hashes unchanged). Apocalypse goes live (ideas/done/apocalypse-golive-flip.md): `APOCALYPSE_ENABLED` true, so in the last 500 ticks of a normal round a Super command with a full meter casts the Apocalypse (every living enemy loses 35 percent max life, once per team per round) and the scripted AI uses it (Normal last 150 ticks, Hard from the window start, Easy never).
 *    Re-record reason: Arcade behaviour changes on purpose (new damage move and AI use), so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (see the done twin).
 * (Unnumbered, no bump: the minion foundation, ideas/done/archon-adept-minion-foundation.md, adds TrapKind.minion 6, `MINIONS_ENABLED` false and an empty `MINION_HERO_ROWS` (it has since gained wispera's Mote Swarm row, mote-swarm-rules-1224; `MINIONS_DEFAULT` stays empty while the flag is false); with them off nothing plants or steps a minion, so no hash moves.)
 * (Unnumbered, dark, hash-neutral, no SIM_VERSION bump: assist-flag-state-block. The flag `yAssist` (flagBit 4096, sorts last) allocates the zero-length-when-off `SimState.assist` block (Arcade only) and event kinds 90-92 exist, but nothing reads, writes or emits them in a tick; the go-live bumps SIM_VERSION in a later slice.)
 * 167: Arcade only (Classic hashes unchanged). Lavax's slot-3 Magma Vent (Lava Crack) goes live: `LAVA_CRACK_ENABLED` and `ARCADE_AI_LAVA_ON` are true, so Lavax plants the Fire Bomb that arms 30 ticks, erupts (22 damage, 112 px, burning) and leaves a lava pool for 100 ticks. No state layout change.
 *    Re-record reason: Magma Vent goes live (signature-slot3-lavax), 64-seed GO (Lavax +2.0 pp in 2v2, none past 5 pp, ideas/done/lavax-lava-crack-2v2-64seed.md); Arcade goldens and all four Arcade baselines (arcade, arcade-2v2, arcade-full, arcade-hard) are re-recorded; Classic goldens change only in the simVersion header.
 * (Unnumbered, dark, hash-neutral with yAssist off, no SIM_VERSION bump: assist-call-bit17. Command bit 17 `assist` (CMD_MAX 0x3ffff, ARCADE_CMD_BITS unchanged; inputMaskFor adds it only for Arcade + yAssist), the buffer stores its rise in `AssistT.pressTick`, `assistStep` in the swap slot calls the assist (cooldown 600, entering 12 ticks, stub end), and `SwapBlock.assisting` refuses a tag meanwhile; without the flag the bit never reaches `prevCmd`, so no hash moves.)
 * 156: Arcade only (Classic hashes unchanged). Ember Moth go-live (signature-slot3-fiara; the sim names it the Ember Flutter): `EMBER_FLUTTER_ENABLED` and
 *    `ARCADE_AI_FLUTTER_ON` flip to true, so Fiara's slot-3 Fire Bomb chases the foe and bursts (20 damage, 56 px), a shot pops it for half, a Water
 *    shot douses it, casting costs 5 hp (never below 1) and the cooldown is 500 ticks; the scripted AI plants it at 56-300 px. No state layout change.
 *    Re-record reason: Ember Moth go-live (signature-slot3-fiara); Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are
 *    re-recorded; balance measured GO first (1v1 Fiara +0.0pp, 2v2 +4.1pp, ideas/done/fiara-ember-flutter-balance-measure.md); Classic goldens change only in the simVersion header.
 *    The Arcade baselines also take in the bench-heal AI flip (79edfc750, merged without a 2v2 re-record).
 * 157: Arcade only (Classic hashes unchanged). Air divert goes live (archon-terrain-rules slice C): `TERRAIN_AIR_DIVERT_ENABLED` flips to true, so on an
 *    air stage a non-air hero's shot inside an air patch gains AIR_DIVERT_STEP (1) vertical velocity per tick (same +1 for both teams, current direction
 *    kept) and emits `projectileDiverted` on patch entry. Water slow and fire burn stay dark. No state layout change.
 *    Re-record reason: air divert live (archon-terrain-rules); Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are
 *    re-recorded; balance measured GO first (1v1 41.3-57.2%, 2v2 64-seed max move lavax -3.9pp, stalemates/timeouts 0, ideas/done/terrain-air-divert-2v2-64seed.md).
 * 158: Arcade only (Classic hashes unchanged). Bloat Slime go-live (signature-slot3-ishimi): `BLOAT_SLIME_ENABLED` and `ARCADE_AI_SLIME_ON` flip to true, so Ishimi's slot-3
 *    Puddle bursts on touch (foe in 112 px slowed 50 percent for 120 ticks, sticky floor 60 ticks), cooldown 500, life 250, and the scripted AI plants it when the foe is within 112 px. No state layout change.
 *    Re-record reason: Bloat Slime goes live; Arcade behaviour changes on purpose (the trap now spawns in Arcade), so Arcade goldens and the Arcade baselines are
 *    re-recorded; balance measured GO first (ideas/done/ishimi-bloat-slime-2v2-64seed.md); Classic goldens change only in the simVersion header.
 * 159: Arcade only (Classic hashes unchanged). Burning goes live (hot-dot-burning-cap2-flip): Arcade matches (arcadeSetup, demoMatch, sim tools, Arcade goldens) set `withOverTime`, so fire-blast burns its victim; burning is tuned to 1 damage per 25-tick pulse, 100 ticks, stack cap 2 (was 2 damage, cap 3). Venom, mending, bleed and static stay off (their riders are dark). No state layout change.
 *    Re-record reason: burning goes live; Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (2v2 64 seeds max 3.4pp, 1v1 16 seeds max 4.1pp, ideas/done/hot-dot-burning-cap2-64-seeds-2026-12-12.md); Classic goldens change only in the simVersion header.
 * 160: Arcade only (Classic hashes unchanged). Mending (HoT) and partner mending go live (hot-dot-partner-mending-flip): HOT_ENABLED and HOT_PARTNER_ENABLED are true, so steal-health leaves mending on its attacker (or the hurt living tag partner at PARTNER_MEND_PM 500) in Arcade matches that set `withOverTime`; mending is retuned to a 75-tick period, 225-tick duration (3 pulses, was 50 / 250). Venom, bleed and static stay off. No state layout change.
 *    Re-record reason: mending goes live; Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (arm C, 2v2 64 seeds max 2.1pp, ideas/done/hot-dot-partner-mending-retune-2026-12-12.md); Classic goldens change only in the simVersion header.
 * 161: Arcade only (Classic hashes unchanged). Grave Tusks go live (signature-slot3-pax): `GRAVE_TUSKS_ENABLED` and `ARCADE_AI_TUSKS_ON` flip to true, so Pax's slot-3 trap bursts on touch (20 damage, stun 70 ticks, cooldown 700, duration 160 after arming, cap 1) and the scripted AI plants it. No state layout change.
 *    Re-record reason: Grave Tusks go live; Arcade behaviour changes on purpose (the trap now spawns in Arcade), so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (ideas/done/pax-tusks-2v2-64seed.md, pax-tusks-balance-measure.md); Classic goldens change only in the simVersion header.
 * 162: Arcade only (Classic hashes unchanged). Ash Maw goes live (signature-slot3-sindarosa): `ASH_MAW_ENABLED` and `ARCADE_AI_MAW_ON` flip to true, so Sindarosa's slot-3 trap bites on touch (18 damage, 60 tick root, burning, cooldown 550, duration 160 after arming) and the scripted AI plants it. No state layout change.
 *    Re-record reason: Ash Maw go-live; Arcade behaviour changes on purpose (the trap now spawns in Arcade), so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (ideas/done/sindarosa-ash-maw-2v2-64seed.md, sindarosa-ash-maw-balance-measure.md); Classic goldens change only in the simVersion header.
 * 163: Arcade only (Classic hashes unchanged). Rime Urchin goes live (signature-slot3-morblass): `RIME_URCHIN_ENABLED` and `ARCADE_AI_URCHIN_ON` flip to true, so Morblass's slot-3 trap freezes on touch (12 damage, 36 ticks plain hit-stun that Guard stops, cooldown 550, duration 160 after arming, fire douses it instantly) and the scripted AI plants it. No state layout change.
 *    Re-record reason: Rime Urchin go-live; Arcade behaviour changes on purpose (Morblass now plants the Urchin instead of the Puddle), so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (ideas/done/morblass-rime-urchin-2v2-64seed.md, morblass-rime-urchin-balance-measure.md); Classic goldens change only in the simVersion header.
 * 164: Arcade only (Classic hashes unchanged). Fire burn terrain goes live (terrain-fire-burn-flip): `TERRAIN_FIRE_BURN_ENABLED` flips to true, so on a fire stage a non-fire hero whose centre is on a fire patch gets the existing burning over-time status in Arcade matches that set `withOverTime` (re-applied only once it is gone). No state layout change.
 *    Re-record reason: fire-burn terrain go-live, SIM_VERSION 164; Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (1v1 max 1.6pp, 2v2 max 3.3pp, ideas/done/terrain-fire-burn-remeasure-1212.md); Classic goldens change only in the simVersion header.
 * 165: Arcade only (Classic hashes unchanged). Brine Leech goes live (signature-slot3-curomo): `BRINE_LEECH_ENABLED` and `ARCADE_AI_LEECH_ON` flip to true, so Curomo's slot-3 Puddle becomes a leech that chases the foe at 70% hero speed, latches for 150 ticks (30% slow, 1 hp per 10 ticks), breaks on Dash, Cleanse, fire or any hit, cooldown 600, with a 5 hp tithe, and the scripted AI plants it. No state layout change.
 *    Re-record reason: Brine Leech go-live; Arcade behaviour changes on purpose (Curomo now plants the leech instead of the Puddle), so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (ideas/done/curomo-leech-2v2-64seed.md, curomo-brine-leech-balance-measure.md); Classic goldens change only in the simVersion header.
 * 166: Arcade only (Classic hashes unchanged). Bleed and melee mending go live (hot-dot-f1-go-live): `BLEED_ENABLED` and `MELEE_HOT_ENABLED` are true, so a landed rock-pellet leaves bleed (1 damage per 25 ticks, 50 ticks, stack cap 2, was 3) and kelp-lash, strangling-branches and tentacle-lash leave mending on their attacker in Arcade matches that set `withOverTime`. Static stays off (pax +5.4 pp in 2v2). No state layout change.
 *    Re-record reason: bleed and melee mending go live; Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (M1 arms BB and H: 1v1 max +3.5 pp, 2v2 max +3.7 pp, ideas/done/hot-dot-m1-measurement.md); Classic goldens change only in the simVersion header.
 * (Unnumbered, dark, hash-neutral with yAssist off, no SIM_VERSION bump: assist-hittable T2. `arcade/assist-hit.ts` makes the running assistant a second hurtbox for enemy melee and shots (x1.5, 1 HP floor, ends the assist with reason hit); without the assist block projectile.ts and melee.ts run exactly as before, so no hash moves. Note: the assist block grows (74 to 138 ints, gem shards) only with yAssist on, so state hashes differ then; goldens run with it off and are unaffected.)
 * 168: Arcade only (Classic hashes unchanged). Magic resource M2a (docs/design/archon-magic.md, ideas/done/archon-magic-resource.md): the `withMagic` sim flag (sorts between withCrowdControl and withOverTime, so withOverTime, withSummons, withWeather, xTrainingHitStun and yAssist move up one world flag bit) and `ArcadeT.magic` (ARCADE_T 26 -> 27, so ARCADE_WORLD_BASE moves by TEAM_COUNT). Dark: nothing reads or writes magic yet and no launcher sets the flag; behaviour is unchanged.
 *    Re-record reason: hashed Arcade team block grew by one Int32 (ArcadeT.magic) and the withMagic flag shifts world flag bits; inputs and events unchanged. Classic goldens change only in the simVersion header.
 * 169: Arcade only (Classic hashes unchanged). Dust Devil goes live (signature-slot3-cyclonius): `DUST_DEVIL_ENABLED` and `ARCADE_AI_DEVIL_ON` flip to true, so Cyclonius's slot-3 Gust becomes a drifting Dust Devil (light shove every 40 ticks, no damage, 200 ticks) and the scripted AI plants it. Balance GO at 64 seeds. No state layout change.
 * 170: Arcade only (Classic hashes unchanged). Static (air shock) goes live (pax-2v2-hot-dot-retune): `STATIC_ENABLED` true and the static OT_SPECS row is period 30, duration 40 (was 20 and 60), so Zephra's static-mote shocks. No state layout change.
 *    Re-record reason: pax static round 2 marginal PASS, pooled pax +3.1 pp over 64 seeds; Arcade goldens and the Arcade baselines change on purpose, Classic goldens only in the simVersion header.
 * 171: Arcade only (Classic hashes unchanged). Homing gem fix (morblass-sindarosa-fireball-damage-87k-1220): a vertical homing shot no longer has its main axis eased to a crawl once its cross speed leaves 0 (the axis is now the faster one), so a Fireball under Homing can no longer hover for 1800 ticks and grow its uncapped 2%/tick damage to 22M (KNOWN-BUG:fireball-damage-cap-typo stays replicated). No state layout change.
 *    Re-record reason: homing shots on a vertical line fly differently, so Arcade runs with the Homing gem change; Classic goldens only in the simVersion header.
 * 172: Arcade only (Classic hashes unchanged). Hard AI ease goes live (hard-ai-spread-slice-c-1221, candidate A2): `ARCADE_AI_HARD_EASE_ON` true, Hard row [10, 9, 800, 900, 900, 6, 50, 30], Hard fatigue floor 500 (was 400). Easy and Normal unchanged. No state layout change.
 *    Re-record reason: Hard AI A2 knobs per hard-ai-spread measurement 2026-12-21 (Hard 1v1 spread sd 24.3 to 12.4); Arcade goldens and the Arcade Hard baseline change on purpose, Classic goldens only in the simVersion header.
 * 173: Arcade only (Classic hashes unchanged). Hard lunge press (hard-ai-1v1-outliers-durrok-vortigal); Easy/Normal unchanged; no state layout change.
 *    Re-record reason: Hard 1v1 durrok 20.6 / vortigal 22.8 below 25; goldens change only in the simVersion header (they run Normal AI), the Arcade Hard baseline changes on purpose.
 * 174: Arcade only (Classic hashes unchanged). Delayed hyper goes live (delayed-hyper-s7-flip-1222): `DELAYED_HYPER_ENABLED` true, so a fresh Super press inside the window of a running team super chains the next living teammate's super for one bar (docs/design/delayed-hyper.md). The AI knob `ARCADE_AI_HYPER_CHAIN_ON` stays off. No state layout change.
 *    Re-record reason: delayed hyper go-live, SIM_VERSION 174; goldens that never chain change only in the simVersion header.
 * 175: Arcade only (Classic hashes unchanged). Gnarlroot goes live (signature-slot3-treenoc): `GNARLROOT_ENABLED` and `ARCADE_AI_GNARL_ON` flip to true, so Treenoc's slot-3 Spike becomes a rooted thorn sapling (whips foes within 140 px every 50 ticks, roots a foe in reach at two successive whips: the gnarlMark lingers rule) and the scripted AI kites back toward it. No state layout change.
 *    Re-record reason: Gnarlroot go-live; Arcade behaviour changes on purpose, so Arcade goldens and the Arcade baselines are re-recorded; balance measured GO first (1v1 16 seeds max move 2.2 pp treenoc, 2v2 8 seeds max 3.2 pp brazgor, stalemates and timeouts unchanged, ideas/done/signature-slot3-treenoc.md); Classic goldens change only in the simVersion header.
 * 176: Arcade only (Classic hashes unchanged). Resonance Chime goes live (signature-slot3-echo): `RESONANCE_CHIME_ENABLED`, `ARCADE_AI_CHIME_ON` and `ARCADE_AI_CHIME_ESCAPE_ON` flip to true, so Echo's slot-3 Gust rings twice (CHIME_DAMAGE 9 each, second ring 1.5x wider after 50 ticks), cooldown CHIME_COOLDOWN_TICKS 800, and the scripted AI plants it and steps out of ring 2. No state layout change.
 *    Re-record reason: Echo Resonance Chime goes live at 9 dmg / 800 cd, measured GO (ideas/done/echo-chime-9-800-2v2-64-seeds-1223.md, echo-chime-remeasure-9-800-8-700.md); Arcade goldens and baselines are re-recorded; Classic goldens change only in the simVersion header.
 * 177: Arcade only (Classic hashes unchanged). Stone Husk goes live (signature-slot3-rokcore): `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` flip to true, so Rokcore's slot-3 Spike is a shell that follows its owner, ends foe shots and breaks at SHELL_HP 40 (SHELL_LIFE_TICKS 300, cooldown SHELL_COOLDOWN_TICKS 650), and the scripted AI plants it on an incoming shot. No state layout change.
 *    Re-record reason: Stone Husk go-live (signature-slot3-rokcore): 1v1 +3.6 pp, 2v2 +0.6 pp at 64 seeds; Arcade goldens and baselines are re-recorded; Classic goldens change only in the simVersion header.
 * 178: Arcade only (Classic hashes unchanged). The Apocalypse becomes a held input (apocalypse-hold-go-live): `APOCALYPSE_HOLD_ENABLED` flips to true, so in the Apocalypse window (last 500 ticks, full meter, unused this round) Super must stay held APOCALYPSE_HOLD_TICKS 30 game ticks to cast; a shorter press does nothing there. The scripted AI already holds Super. No state layout change.
 *    Re-record reason: Apocalypse hold go-live, measured GO first (64 seeds, max move 1.0 pp in 1v1 and 2v2, ideas/done/apocalypse-hold-measure-1223.md); Arcade goldens and the Arcade baselines that change are re-recorded; Classic goldens change only in the simVersion header.
 * 179: Arcade only (Classic hashes unchanged). Easy and Normal AI walk round rocks like Hard (tour-hero-blocks-74s-1224): `slide` sweeps the box over the whole look-ahead and needs only ARCADE_AI_WALL_PROBE px at a wall at every level, and a dash into a rock is walked round; the 8 px end-point test let them hold a move the sim refused (frozen for over 1500 ticks under the top wall). No state layout change.
 *    Re-record reason: owner-visible frozen computer hero; Easy and Normal behaviour changes on purpose, so Arcade goldens and the Arcade baselines that change are re-recorded; Classic goldens change only in the simVersion header.
 * 180: Arcade only (Classic hashes unchanged). The AI lets go of Down when it cleanses itself in 2v2 (ai-cleanse-clears-down-1224): Down + Cleanse is the partner Cleanse, so its own debuff stayed and the cast went to a partner with nothing to clear; the bench heal waits for that tick. 1v1 is unchanged. No state layout change.
 *    Re-record reason: AI bug fix, measured GO first (2v2, 64 seeds, max move 3.6 pp morblass); Arcade goldens and the Arcade 2v2 baseline are re-recorded where they change; other goldens change only in the simVersion header.
 * 181: Arcade only (Classic hashes unchanged). Orbs go live (magic-m11-flip-1224): `MAGIC_ENABLED` is true, so production Arcade setups set `withMagic`: spells cost orbs from a shared team pool, Water's element press casts Freeze, and Cleanse and the element spells use the magic locks. No state layout change.
 *    Re-record reason: Orbs go live, measured GO first (64 seeds per base, bases 1 and 5000, ideas/done/magic-measure-golive-1224.md); the AI-played Arcade goldens and the Arcade baselines change on purpose; other goldens change only in the simVersion header.
 * 182: Arcade only (Classic hashes unchanged). The Guard feint goes live (cast-abort-golive-1225): `CAST_ABORT_ENABLED` is true, so a fresh Guard press removes your own unhit melee wind-up, or your own shot at most CAST_ABORT_SHOT_WINDOW_TICKS 6 ticks after it was fired; the cooldown stays spent and a held Guard cancels nothing. No state layout change.
 *    Re-record reason: Guard feint go-live, measured GO first (64 seeds, max move 1.5 pp in 1v1 and 2.5 pp in 2v2, ideas/done/cast-abort-fresh-press-measure-1224.md); goldens that never feint change only in the simVersion header.
 * 183: Arcade only (Classic hashes unchanged). The partner assist goes live (assist-golive-1227): `ASSIST_ENABLED` is true, so Arcade team fights (2v2, 3v3; not local two-player, not online) set the sim flag `yAssist`, and the Arcade AI knob `ARCADE_AI_ASSIST_ON` is true, so Normal and Hard call their partner. 1v1 setups are unchanged. No state layout change.
 *    Re-record reason: the AI calls assists, so Arcade team goldens and the 2v2 balance baseline move; the arcade-assist golden is new; goldens with no assist change only in the simVersion header.
 * 184: Arcade only (Classic hashes unchanged). Mote Swarm goes live (archon-adept-minion-foundation): `MINIONS_ENABLED` is true, so Wispera's slot-3 Gust becomes a chasing swarm (4 hp tithe, life 150 ticks, cooldown 650, cap 1; a touch every 14 ticks moves 1 hp to her with no hit or stun, never below 1; a Cleanse in reach or 10 damage ends it), and `ARCADE_AI_STRIKE_MINION_ON` is true, so the scripted AI strikes an armed foe swarm in melee reach. No state layout change.
 *    Re-record reason: Mote Swarm go-live, measured GO first (64 seeds, max move 0.8 pp in 1v1 and 1.7 pp in 2v2, no 2v2 timeouts); goldens without Wispera change only in the simVersion header; the Arcade 1v1 and 2v2 baselines change on purpose.
 * 185: Arcade only (Classic hashes unchanged). The computer opponent keeps fighting instead of standing still (computer-opponent-stands-still-1227): `ARCADE_AI_BUFF_WALK_ON`, `ARCADE_AI_WALL_REACH_ON` (Hard only), `ARCADE_AI_SNAG_ROOM_ON` and `ARCADE_AI_ROCK_ROOM_ON` are true, so a buff-first hero walks to where its second ability lands, Hard strikes a cornered foe it can reach, the step before a Snag goes where there is room and no walk round a rock takes a side the hero does not fit. With that play Treenoc fell to 39.2% in 1v1, so his 1v1 life rose (`hpPm` 6789 -> 6987, `ARCADE_2V2_LIFE_PM` 706 -> 686; 2v2 and 3v3 life unchanged). No state layout change.
 *    Re-record reason: the computer plays differently, on purpose; balance measured GO first (64 seeds, 1v1 largest move Ishimi -4.9 points, 2v2 all within 5 points).
 * 186: Arcade only (Classic hashes unchanged). The light/dark cycle goes live (archon-luminance-sim-slot): `LUMINANCE_SIM_ON` is true, so a phase of day that starts from the match seed and changes every 750 game ticks gives one element +10% direct-hit damage and its opposite -5% (the existing terrain cap applies), with a phase-change event. The older, never released day and night swing (`systems/arcade/light-cycle.ts`, a false flag) is removed with no behaviour change. No state layout change.
 *    Re-record reason: the light/dark cycle goes live, measured GO first (64 seeds, largest 2v2 moves quarrak -2.4 and cyclonius +2.3 points, largest 1v1 move abyssor -1.6, timeouts 0 and stalemates 6 on both sides); Arcade goldens and both Arcade balance baselines change on purpose.
 * 187: Arcade team fights only (Classic and 1v1 unchanged). The Super combo life limit goes live in team fights (super-chain-damage-cap-1227): once one combo has taken 900 pm of the max life of a victim whose team fields 2 or more heroes, further Super hits in it add no damage (`capSuperDamage`, `systems/arcade/combo.ts`). The measurement-only sim flag `zSuperComboCap` (bit 16384, the last one, so no other flag bit moves) is removed. No state layout change.
 *    Re-record reason: repeated Supers in one combo could take a whole life (class bug), so Arcade team fights with such a combo change on purpose; measured first (64 seeds, largest 2v2 move Ishimi -3.4 points, no timeouts; tried in 1v1 and left out, Sindarosa rose above 60%). Every golden changes only in the simVersion header.
 * 188: Arcade only (Classic hashes unchanged). A knocked-out hero can no longer hurt anyone's score or come back (no-fight-gets-stuck-1228): wounds pulse only during the fight, never take more than the health left and run before the death pass (`step.ts`), a knocked-out caster's Steal Health heals no one, and Molten Hide takes nothing from a knocked-out attacker. No state layout change.
 *    Re-record reason: two knockout faults (a wound killing the round winner, a corpse gaining health) fixed on purpose; goldens with no wound or swing live at a knockout change only in the simVersion header.
 * 189: Arcade only (Classic hashes unchanged). The computer opponent hits more and misses less (computer-uses-every-move-1228): `ARCADE_AI_CLINCH_STRIKE_ON` (Hard strikes in a clinch instead of stepping apart), `ARCADE_AI_FIRST_MOVE_ON` (buff, heal, ring and slowing first moves are pressed on their moment), `ARCADE_AI_STRIKE_REACH_ON` and `ARCADE_AI_SHOT_REACH_ON` (no press that cannot reach) and `ARCADE_AI_LINE_STEP_ON` (a ranged hero left standing steps onto the foe's line, unless a rock cuts that line: goldens re-recorded once more for this rock test) are true. No state layout change.
 *    Re-record reason: the computer plays differently, on purpose; goldens with no scripted AI, or where no rule acts, change only in the simVersion header.
 * 190: Arcade only (Classic hashes unchanged). Nothing leaves the arena or carries on after leaving play (nothing-leaves-the-arena-1228): a Giant gem at a wall or ceiling keeps the hero inside, tag and assist use the CURRENT body size (grown heroes included), a Double Missile shot from the left or top wall is not deleted at once, a tag clears the incoming hero's old knockback, a knocked-out caster's Hurricane ends, and the sky's own rain and wind do nothing while a called weather shows. No state layout change.
 *    Re-record reason: physical-limit faults fixed on purpose; goldens where none of these happens change only in the simVersion header.
 * 191: Arcade only (Classic hashes unchanged). Effects add up to what they say, partners aim and shots are shaped as drawn (effects-add-up-and-partners-aim-1228): stacked armour stops at 75%, a second Fade lasts its own time, slows and boosts give back exactly what they took (a hero slowed to nothing walks, dashes, charges and leeches at half speed), a Bubble guard takes the effects riding on the hit, venom halves lifesteal and draining Supers, an upright or diagonal shot's hit box lies along its flight, the computer's partner is called only when its aim is on the foe, the computer does not press Tag while its partner is on screen, parrying a partner's swing does not stun the point hero, a parried Snag does not root and a held guard stops the Brine Leech latch and the Lava Crack drip, and the Quake step gem starts no new stun inside the stun-immune window (no-endless-locks-1228). No state layout change.
 *    Re-record reason: rule faults fixed on purpose and the computer plays differently; goldens where none of these happens change only in the simVersion header.
 * 192: Arcade only; Classic golden hashes unchanged (they record with every flag off, as the default flag bits are hashed). Run is worth pressing, and rests, slows, wall shots and sudden death do what they say.
 *    Run (run-boost-and-stun-break-1227): `experimentalRunBoost` and `experimentalRunStunBreak` are true in `DEFAULT_SIM_FLAGS`, so a run lasts 150 ticks at 1.2 times walking speed, is ready 250 ticks after it ends, and a Run press made after a hit ends the stun (not a Super's, not rooted or held), with no invulnerability even for a Run Away; a second Run press no longer stops any run in its first 15 ticks (`RUN_BREAK_HOLD_TICKS`), and a Super hit that stuns keeps the victim's Run on cooldown until that stun ends (`holdRunThroughStun`); a knockout ends the hero's run (`death.ts`), with the flags on or off.
 *    Rules (rests-slows-and-wall-shots-right-1228): a rest tick never takes health from a hero above its cap, a timed slow or boost gives back exactly the stored amount it took, a wide shot fired point-blank into the left or top wall gets its hit test (and, parried there, flies back instead of vanishing), the time-over score is rounded down once per team, and in sudden death life is measured against each hero's starting share, so an unhurt one is a draw.
 *    2v2 life re-fit, measured afterwards in docs/BALANCE.md (64 seeds, Run off -> on: ishimi 47.7 -> 55.7, brazgor 55.6 -> 60.5, vortigal 43.3 -> 38.9, echo 47.4 -> 44.0; about 1 point per 1 percent of life, the pooled slope of v109): `ARCADE_2V2_LIFE_PM` ishimi 729 -> 697, brazgor 419 -> 405, vortigal 579 -> 605, echo 614 -> 637, with `ARCADE_3V3_LIFE_ADJ_PM` ishimi 960 -> 1004, brazgor 1035, vortigal 957, echo 964, so 3v3 life is bit-identical. Those four keep their 1v1 numbers.
 *    Quarrak, after the 64-seed measurement (2v2 50.2 -> 55.8, 1v1 39.8): 1v1 life `hpPm` 3796 -> 3872, `ARCADE_2V2_LIFE_PM` 640 -> 600 and `ARCADE_3V3_LIFE_ADJ_PM` 1046 (2v2 life 3157 -> 3019, 3v3 life 2429 as before). No state layout change.
 *    3v3 life re-fit (balance-3v3-spread-1225), after the two steps above, so their 3v3 rows and 3v3 life no longer stand: `ARCADE_3V3_LIFE_ADJ_PM` only (new rows cyclonius 850, glimmaw 850, treenoc 1050, durrok 1050, nykra 1150, abyssor 1150, hyalia 988, umbrel 988, morblass 1015; every earlier row but fiara's and vortigal's moved), so any side of three heroes plays differently and sides of one or two do not. 64 seeds before: 29.7 (lavax) to 71.3 % (sindarosa); 64 seeds after: 44.0 (glimmaw) to 57.1 % (umbrel) (docs/BALANCE.md "3v3 re-fit"). The Arcade goldens with a three-hero side (cc, elemental, tag3, traps, weather) are re-recorded for this.
 *    Minion area hits (archon-adept-minion-foundation): `MINION_AREA_HITS_ON` is true, so a Tidal Wave (once per wave) and the Ember Flutter burst (the half burst of a popped one too) take their own damage off a foe's Mote Swarm. No state layout change.
 *    Re-record reason: Run and four rule faults change Arcade fights on purpose; every Arcade golden also changes its flag header and hashes.
 *
 * 193: Arcade only (Classic hashes unchanged). A run goes round the rocks of an earth stage (run-stops-at-earth-rocks-1229): Run Away and Run Towards of a hero that rocks hold take the shortest way round to where they were heading
 *    (the edge away from the foe, or contact), planned anew each tick from the positions (`systems/arcade/run-route.ts`), and stand only where no way fits. A dash in a run goes the same way. Runs with no rock near their way, earth heroes and the other stages play as in 192. No state layout change.
 *    Re-record reason: earth-stage fights with a run near a rock change on purpose; every golden also changes its version header.
 *    Also 193 (hard-weaker-than-normal-1229): the Hard footsies jitter hold is for melee heroes only. Held to its old step for up to 7 ticks, a Hard ranged hero could neither line up nor leave a shot's line and fired behind itself; lavax won 30 % and zephra 41 % against
 *    their own Normal selves, now 53 and 52 % (32 seeds, sides swapped). Easy and Normal play bit-identically.
 *
 * 194: Arcade only (Classic hashes unchanged). Computer opponents no longer stand still or swing at nothing (computer-opponents-stand-still): a press that cannot hit is dropped before the buff walk looks for a step, the walk of a
 *    buff hero goes round a rock across its line (and then skips the zoning), and a ranged hero already on the foe's line presses a ready unsteered shot that would land. No state layout change.
 *    Re-record reason: the computer plays differently, on purpose; goldens where none of these rules acts change only in the simVersion header.
 */
export const SIM_VERSION = 194;
