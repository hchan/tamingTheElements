/**
 * Arcade ruleset tuning (docs/FUN-DESIGN.md sections 2 and 2.13). Skeleton: each Arcade work package adds its table
 * here as starting values, tuned by the fun metrics. Sim data: changing a value bumps SIM_VERSION. Classic never reads
 * this file. The per-race Arcade numbers (WP-arcade-numbers) are in `src/core/sim/arcade-numbers.ts`.
 */
import type { Aabb } from '../math/aabb';
import { ARENA_HEIGHT, ARENA_WIDTH, CHARACTER_HEIGHT, CHARACTER_WIDTH } from './chapters';
import type { Element } from './elements';

export * from './arcade-traps';

/** Hit strength tier, the index into every per-strength table (hit-stop, stun, knockback). */
export const HitStrength = { light: 0, medium: 1, heavy: 2, super: 3 } as const;
export type HitStrengthValue = (typeof HitStrength)[keyof typeof HitStrength];

/** One value per HitStrength tier, in tier order. */
export type PerStrength = readonly [light: number, medium: number, heavy: number, superHit: number];

/** Hit-stop length in ticks by strength (FUN-DESIGN 2.2): light 4, medium 6, heavy 8, super hit 10. */
export const HIT_STOP_TICKS: PerStrength = [4, 6, 8, 10];
/** Hit-stop of a parry (WP-arcade-guard-parry) and of a KO (a hit that empties the victim's HP), in ticks. */
export const PARRY_HIT_STOP_TICKS = 10;
export const KO_HIT_STOP_TICKS = 30;

/** `hitStop.cause` payload values (FUN-DESIGN 2.1 event table). */
export const HitStopCause = { hit: 0, parry: 1, super: 2, ko: 3 } as const;

/** Strength from the base damage at level 0: light under 15, medium 15 to 29, heavy 30 or more. */
export const MEDIUM_MIN_DAMAGE = 15;
export const HEAVY_MIN_DAMAGE = 30;

/**
 * Per-ability strength overrides (by ability slug), applied instead of the damage rule and the melee tier bump.
 * Hurricane hits every 25 ticks for a damage that halves each hit, so its hits stay light.
 */
export const HIT_STRENGTH_OVERRIDE: Readonly<Partial<Record<string, HitStrengthValue>>> = {
  hurricane: HitStrength.light,
  // Roster-24 batch 1 (SIM_VERSION 72): knockback is strength-driven, so the push abilities are forced up a tier.
  'boulder-roll': HitStrength.heavy,
  'bell-pulse': HitStrength.medium,
  'ember-bite': HitStrength.light, // roster-24 Kindrel: a rapid light chain, not a medium jab like Talon Rake and Bristle Stomp
  'forge-gore': HitStrength.heavy, // roster-24 B2: Brazgor's anvil blow
  // Roster-24 batch 3: the grab and the dive are heavy blows.
  'wyrm-coil': HitStrength.heavy,
  stoop: HitStrength.heavy,
};

/**
 * Strength tier of an ability's hit: the damage rule, plus one tier for melee (capped at heavy, since only supers
 * are strength 3), unless HIT_STRENGTH_OVERRIDE names the ability.
 */
export function hitStrengthFor(slug: string, baseDamage: number, melee: boolean): HitStrengthValue {
  const forced = HIT_STRENGTH_OVERRIDE[slug];
  if (forced !== undefined) return forced;
  const tier = baseDamage >= HEAVY_MIN_DAMAGE ? 2 : baseDamage >= MEDIUM_MIN_DAMAGE ? 1 : 0;
  return (melee && tier < 2 ? tier + 1 : tier) as HitStrengthValue;
}

/**
 * Hit-stun in game ticks by strength (FUN-DESIGN 2.3): light 12, medium 16, heavy 20, super 26 (SIM_VERSION 117 nerf: stun is a
 * rare skill, so a plain hit is a flinch; was 32/38/44/48). Each hit taken while already stunned (`juggle`) takes JUGGLE_STUN_STEP off,
 * never below MIN_HIT_STUN_TICKS. Only Tornado, Ice Blast and Wyrm Coil keep a longer stun (HIT_STUN_OVERRIDE).
 */
export const HIT_STUN_TICKS: PerStrength = [12, 16, 20, 26];
/** SIM_VERSION 104: 6 (was 2), so a juggle chain shortens fast (FUN-DESIGN 2.3). */
export const JUGGLE_STUN_STEP = 4;
export const MIN_HIT_STUN_TICKS = 6;
/** At `juggle >= JUGGLE_LIMIT` the next hit deals damage but no stun and the victim recovers. */
export const JUGGLE_LIMIT = 3;
/** A combo's stun chain never exceeds this many game ticks (1.2 s, SIM_VERSION 124; 72 at 117-123): the hit that would pass it ends the stun instead. */
export const COMBO_STUN_CAP_TICKS = 60;
/**
 * SIM_VERSION 118: a super combo's stun chain never exceeds this many game ticks. It sits above the longest single-super
 * chain measured (comboStunTotal max 78, P95 59 over 2,571 runs), so a lone super is rarely cut short, but a second or third
 * super cannot extend the chain (v117 let supers skip the cap: chains of 113-135 game ticks). The stun of a normal combo that
 * a super lands on counts toward the 80 too; since SIM_VERSION 119 a super hit past the 80 is clamped to the room left (stunCap recovery only at room 0).
 */
export const SUPER_COMBO_STUN_CAP_TICKS = 66;
/** Invulnerability after either cap ends a combo (`recovered` reason 1 or 2), so a capped combo cannot restart at once. */
export const RECOVERY_INVULN_TICKS = 20;
/** Game ticks after any stun ends in which a plain hit still lands (damage, knockback) but starts no new stun (SIM_VERSION 98). */
export const STUN_IMMUNE_TICKS = 30;
/** Tornado stuns (heavy, obeying the caps) instead of the Classic 150-tick freeze. */
export const FREEZE_STUN_TICKS = 45;
/** WP-snag-tune: hit-stun of the Snag hit in game ticks (the Vines' 60 stun would chain into the root; FUN-DESIGN 2.20). */
export const SNAG_STUN_TICKS = 12;
export const HIT_STUN_OVERRIDE: Readonly<Partial<Record<string, number>>> = {
  tornado: FREEZE_STUN_TICKS,
  'entangling-vines': SNAG_STUN_TICKS,
  'abyss-flash': 20, // roster-24 B2: Glimmaw's stun burst
  'ice-blast': 40, // SIM_VERSION 117: Morblass's signature freeze, one of the three real stuns (with tornado and wyrm-coil)
  'wyrm-coil': 24, // roster-24 B3: Ouroth's grab holds the victim while it is thrown
  'abyssal-pull': 6, // roster-24 B3: a flinch after the drag (SIM_VERSION 117: 12 -> 6)
};

/** Base hit-stun of an ability's hit: the override, else the strength table. */
export function hitStunFor(slug: string, strength: HitStrengthValue): number {
  return HIT_STUN_OVERRIDE[slug] ?? HIT_STUN_TICKS[strength];
}

/** `recovered.reason` payload values (FUN-DESIGN 2.1 event table). */
/**
 * Charge (FUN-DESIGN 2.17, WP 36), in game ticks. A melee hero's charge press rushes along the 8-way line towards the
 * opponent for CHARGE_TICKS at CHARGE_SPEED_MULT x `speed`, at most CHARGE_MAX_STEP_PX per axis and tick (so 360 px in
 * all), not invulnerable but armoured: hits taken while charging deal damage without knockback or hit-stun. Touching a vulnerable opponent lands a medium-strength hit of CHARGE_DAMAGE base damage and
 * CHARGE_STUN_TICKS of hit-stun, gives the charger METER_CHARGE and buffers its primary for the next tick. The next
 * charge is ready CHARGE_COOLDOWN_TICKS after the start. A diagonal needs each axis offset under twice the other.
 * `ChargeEnd` is the `chargeEnded` reason; the AI charges from CHARGE_AI_MIN_DIST px (centre distance, per axis).
 */
export const CHARGE_TICKS = 12;
export const CHARGE_SPEED_MULT = 5;
export const CHARGE_MAX_STEP_PX = 30;
export const CHARGE_COOLDOWN_TICKS = 300;
export const CHARGE_STUN_TICKS = 16;
export const CHARGE_DAMAGE = 12;
export const METER_CHARGE = 40;
export const CHARGE_AI_MIN_DIST = 200;
export const ChargeEnd = { expired: 0, arrived: 1, blocked: 2, interrupted: 3 } as const;

/**
 * Run Away / Run Towards (FUN-DESIGN 2.29), in game ticks. A run lasts RUN_TICKS (5 s) and its cooldown counts from the run's
 * end, RUN_COOLDOWN_TICKS (7 s). The speed per mille multiplies the walk speed (1000 = as walking). Towards holds when the gap to
 * the foe is at most RUN_CONTACT_GAP_PX on an axis; Away stops on an axis with less than RUN_EDGE_PX of room to the arena edge.
 * `RunEnd` is the `runEnded` reason.
 */
export const RUN_TICKS = 250;
export const RUN_COOLDOWN_TICKS = 350;
export const RUN_AWAY_SPEED_PM = 1000;
export const RUN_TOWARDS_SPEED_PM = 1000;
export const RUN_CONTACT_GAP_PX = 8;
export const RUN_EDGE_PX = 8;
/** A Run Away (not Run Towards) is invulnerable for its first RUN_INVULN_TICKS ticks (SF back-dash style; SIM_VERSION 125). */
export const RUN_INVULN_TICKS = 6;
export const RunEnd = { expired: 0, broken: 1, interrupted: 2, tagged: 3 } as const;
/**
 * The boosted Run (flag experimentalRunBoost, default off): it replaces RUN_TICKS, RUN_COOLDOWN_TICKS and both speeds.
 * Read through the helpers of systems/arcade/run-move.ts.
 */
export const RUN_BOOST_TICKS = 150;
export const RUN_BOOST_COOLDOWN_TICKS = 250;
export const RUN_BOOST_SPEED_PM = 1200;
/** Flag experimentalRunStunBreak (default off): a Run press within the first ticks of a run does not stop it. */
export const RUN_BREAK_HOLD_TICKS = 15;
/** `assistEnded` reason (dark, flag yAssist): the assistant left, was hit, a KO swap replaced it, or the round reset. */
export const AssistEnd = { left: 0, hit: 1, koSwap: 2, roundReset: 3 } as const;

export const RecoveredReason = { stunEnded: 0, juggleCap: 1, stunCap: 2 } as const;

/**
 * Knockback start speed in Q4 (1/16 px per tick) by strength: light 96 (6 px per tick), medium 144, heavy 224, super
 * 256. It decays by KNOCKBACK_DECAY_Q4 (1 px per tick) every game tick, so light travels 21 px, medium 45, heavy 105.
 */
export const KNOCKBACK_Q4: PerStrength = [96, 144, 224, 256];
export const KNOCKBACK_DECAY_Q4 = 16;
export const Q4_ONE = 16;

/**
 * Corner pushback (SIM_VERSION 84, FUN-DESIGN 2.3): a hit from an attacker whose centre is within CORNER_PUSH_RANGE_PX of the
 * victim's, that would carry the victim past a side wall, gives the travel the wall swallowed to the attacker as a lunge away from
 * the wall (the SF corner rule), so a cornered fighter is not held point blank. Zoning from farther out still corners.
 * CORNER_PUSH_PM is the share of the swallowed travel handed over, in pm.
 */
export const CORNER_PUSH_RANGE_PX = 240;
export const CORNER_PUSH_PM = 1000;

/**
 * Combo damage scaling in pm by hit index (FUN-DESIGN 2.4): hits 1..6 of a combo take COMBO_SCALE_PM[hit - 1], later
 * hits COMBO_SCALE_FLOOR_PM. A super keeps at least SUPER_COMBO_FLOOR_PM (a super that starts a combo is hit 1: 1000).
 */
export const COMBO_SCALE_PM = [1000, 1000, 900, 800, 700, 600] as const;
export const COMBO_SCALE_FLOOR_PM = 500;
export const SUPER_COMBO_FLOOR_PM = 600;
/**
 * Super combo life limit (idea super-chain-damage-cap-1227), built dark: once one combo has taken SUPER_COMBO_LIFE_CAP_PM of
 * the victim's max life (SUPER_COMBO_LIFE_CAP_TEAM_PM when the victim's team fields 2 or more heroes: 2v2 bars are smaller,
 * and at 650 pm the limit moved heroes there by up to 10 pp), further Super hits in it land but add no damage
 * (`capSuperDamage`, sim/systems/arcade/combo.ts). Off: byte-identical. The sim flag `zSuperComboCap` turns it on for one
 * match, for measurement.
 */
export const SUPER_COMBO_LIFE_CAP_ON: boolean = false;
export const SUPER_COMBO_LIFE_CAP_PM = 650;
export const SUPER_COMBO_LIFE_CAP_TEAM_PM = 900;

/** Damage scale (pm) of combo hit `hit` (1-based) at `strength`. */
export function comboScalePm(hit: number, strength: HitStrengthValue): number {
  const pm = COMBO_SCALE_PM[hit - 1] ?? COMBO_SCALE_FLOOR_PM;
  return strength === HitStrength.super ? Math.max(pm, SUPER_COMBO_FLOOR_PM) : pm;
}

/**
 * Hyper meter (FUN-DESIGN 2.5): per team, 0..METER_MAX in bars of METER_BAR. Gains are level-independent: dealing
 * damage gives `floor(dealt * METER_DEAL_PM / victimMaxHp)` (a full life bar dealt is 0.8 bars), taking it
 * `floor(dealt * METER_TAKE_PM / victimMaxHp)`; each cast +METER_CAST, a parry +METER_PARRY, a perfect dodge
 * +METER_PERFECT_DODGE and a clash +METER_CLASH to each side.
 */
export const METER_BAR = 1000;
export const METER_BARS = 3;
export const METER_MAX = METER_BAR * METER_BARS;
export const METER_DEAL_PM = 800;
export const METER_TAKE_PM = 600;
export const METER_CAST = 20;
export const METER_PARRY = 150;
export const METER_PERFECT_DODGE = 100;
export const METER_CLASH = 50;

/**
 * Elemental clash (FUN-DESIGN 2.9, WP 18): overlapping projectiles of opposing teams clash by their owners' elements.
 * The advantaged one survives with damage `max(hp - loserHp / CLASH_LOSER_DIV, hp / CLASH_FLOOR_DIV)`; any other
 * relation destroys both. Both divisors are powers of two, so the divisions are exact in binary floating point (no
 * rounding; only the IEEE subtraction rounds, the same in every engine). Each side gains METER_CLASH.
 */
export const CLASH_LOSER_DIV = 2;
export const CLASH_FLOOR_DIV = 4;

/**
 * Lavax clash-immune shot (ideas/done/lavax-clash-immune-shot.md; DARK: nothing uses it while this is false).
 * Flag on: a projectile owned by LAVAX_CLASH_OWNER never loses a clash against another race's projectile (it wins as if
 * advantaged, with `clashHp`); two Lavax projectiles cannot meet (same team) and a Lavax mirror falls back to the
 * elements. Softens the 0 of 51 shots Lavax wins against water.
 */
export const LAVAX_CLASH_IMMUNE_ENABLED = false;
export const LAVAX_CLASH_OWNER = 'lavax';

/**
 * Super (FUN-DESIGN 2.5, WP 8): costs SUPER_COST meter and `canAct`; freezes the game SUPER_FREEZE_TICKS (the
 * cinematic) with the caster invulnerable through it and SUPER_INVULN_AFTER_TICKS game ticks past it. The generic
 * "Elemental Burst" (every race until the archetype WPs) is the Fire Inferno Beam shape: a SUPER_BAND_PX band from the
 * caster's centre to the arena wall on its facing side, active SUPER_ACTIVE_TICKS, one strength-3 hit every
 * SUPER_HIT_EVERY ticks (5 hits): the first one that connects is the SUPER_OPENER_DAMAGE opener with the full super
 * hit-stop, the rest SUPER_HIT_DAMAGE with a short SUPER_FOLLOW_STOP_TICKS stop. The caster cannot act until `superEnded`.
 * SIM_VERSION 58 (QA r27, the super landed late): the freeze 40 -> 16 ticks and the front-loaded opener, so the first
 * big hit lands about 17 frames after the press instead of 41 (tools/sim/super-timing.ts measures it).
 */
export const SUPER_COST = METER_BAR;
export const SUPER_FREEZE_TICKS = 16;
export const SUPER_INVULN_AFTER_TICKS = 8;
export const SUPER_ACTIVE_TICKS = 25;
export const SUPER_HIT_EVERY = 5;
export const SUPER_HIT_DAMAGE = 20;
export const SUPER_OPENER_DAMAGE = 90;
/** Hit-stop of a super's follow-up hits (the opener and a KO keep their own, longer stops). */
export const SUPER_FOLLOW_STOP_TICKS = 4;
export const SUPER_BAND_PX = 160;
/** `superStarted.superId` of the generic Elemental Burst; the race variants of the archetype WPs get their own ids. */
export const SUPER_ELEMENTAL_BURST = 0;

/**
 * Input windows (FUN-DESIGN 2.12), in game ticks (a freeze does not age a press). A press of primary, secondary or super
 * that cannot run at once runs on the first tick it can within BUFFER_TICKS of the press (age 0..BUFFER_TICKS), once.
 * Primary and secondary pressed within SUPER_CHORD_TICKS of each other (0..SUPER_CHORD_TICKS apart) are a super press
 * when the team has SUPER_COST meter and no super running. The dash and parry windows are with the dash and guard tables.
 */
export const BUFFER_TICKS = 8;
export const SUPER_CHORD_TICKS = 3;

/**
 * Rounds (FUN-DESIGN 2.10, WP 13): `ArcadeW.phase` values. A fresh Arcade world is in `intro` of round 0; the `cleanup`
 * slot (`arcadeRound`) starts round 1 on the first tick. `over` follows the last `roundEnd`, and `endSystem` then emits
 * `matchEnded`. Only `fight` lets characters act or be hit.
 */
export const RoundPhase = { intro: 0, fight: 1, ko: 2, roundEnd: 3, over: 4 } as const;
/**
 * Phase lengths in `W.tick` ticks (real time; a phase ends on the first tick that runs its systems at or past the
 * deadline): the intro, the KO phase after the KO hit-stop (its first KO_SLOWMO_TICKS run at half speed: the game clock
 * advances every second tick), and the round end. The round timer is in game ticks, so it pauses during freezes.
 */
export const ROUND_INTRO_TICKS = 70;
export const KO_PHASE_TICKS = 120;
export const KO_SLOWMO_TICKS = 60;
export const ROUND_END_TICKS = 60;
export const ROUND_TIMER_TICKS = 4500;
/** Best of 3: the match ends once a team has this many round wins (a draw round scores for both). */
export const ROUNDS_TO_WIN = 2;
/**
 * Sudden death: when a draw round leaves both teams on ROUNDS_TO_WIN, one extra round decides the match (a deciding
 * round; round wins may reach ROUNDS_TO_WIN + 1). Everyone starts at SUDDEN_HP_PM of max life (a hit or two decides it)
 * with a SUDDEN_TIMER_TICKS timer; a draw there stands as a drawn match.
 */
export const SUDDEN_HP_PM = 100;
export const SUDDEN_TIMER_TICKS = 1500;
/** Time over compares the sum of `floor(hp * HP_PM / maxHp)` over each team's roster: higher wins, equal is a draw. */
export const HP_PM = 1000;

/**
 * Dash (FUN-DESIGN 2.7, WP 15), in game ticks. A dash press (`Cmd.dash`, buffered like the attacks) or the same
 * direction pressed twice within DOUBLE_TAP_TICKS (rising edges, 0..DOUBLE_TAP_TICKS apart) starts a dash: DASH_TICKS
 * at DASH_SPEED_MULT x `speed` along the held direction (or the aim), invulnerable on dash ticks DASH_INVULN_FROM ..
 * DASH_INVULN_TO (1-based), then DASH_RECOVERY_TICKS without acting; the next dash is ready DASH_COOLDOWN_TICKS after
 * the start. An enemy projectile overlapping the dasher on its invulnerable ticks is a perfect dodge (METER_PERFECT_DODGE,
 * once per dash). A dash within DASH_CANCEL_TICKS of the team's last confirmed hit cancels the dasher's melee recovery.
 */
export const DASH_TICKS = 12;
export const DASH_SPEED_MULT = 3;
export const DASH_INVULN_FROM = 2;
export const DASH_INVULN_TO = 7;
export const DASH_RECOVERY_TICKS = 6;
export const DASH_COOLDOWN_TICKS = 30;
export const DOUBLE_TAP_TICKS = 12;
export const DASH_CANCEL_TICKS = 10;

/**
 * Guard and parry (FUN-DESIGN 2.8, WP 16), in game ticks. Holding `Cmd.guard` blocks every hit but a super: the hit
 * deals GUARD_CHIP_PM of its damage, the light knockback and BLOCK_STUN_TICKS of block-stun (no hit-stun, no combo),
 * and drains `floor(chip * GUARD_DRAIN_PM / maxHp)` of the guard meter (GUARD_MAX), which regenerates GUARD_REGEN per
 * game tick while not guarding. Emptied: `guardBroken` and GUARD_BREAK_STUN_TICKS of stun. A guard press starts a
 * parry window: a hit 0..PARRY_TICKS game ticks later is parried (no damage, PARRY_HIT_STOP_TICKS, METER_PARRY; a
 * projectile is reflected, a melee attacker is stunned PARRY_STUN_TICKS). A window that ends without a hit locks new
 * parries for PARRY_LOCK_TICKS; a press meanwhile is dropped.
 */
export const GUARD_CHIP_PM = 250;
export const BLOCK_STUN_TICKS = 8;
export const GUARD_MAX = 1000;
/**
 * 2000 before WP-arcade-numbers. The drain is a share of the guard's max HP, and Arcade lives are now about 4x the
 * damage that hits them (ARCADE_RACE_NUMBERS: `hpPm / damagePm` is about 4 for every race), so at 2000 a guard took
 * about 4x the blocked hits to break (a guard held against Fire Blast never broke); 4 x 2000 keeps the hit count.
 */
export const GUARD_DRAIN_PM = 8000;
export const GUARD_REGEN = 5;
export const GUARD_BREAK_STUN_TICKS = 45;
export const PARRY_TICKS = 8;
export const PARRY_STUN_TICKS = 20;
export const PARRY_LOCK_TICKS = 20;

/**
 * Weather (FUN-DESIGN 2.14, WP 29), in game ticks. A `Cmd.weather` press (buffered like the dash) by a character that
 * `canAct` and whose weather is ready calls the weather of its element (the WEATHER_ELEMENTS row whose favoured element
 * is the caster's) for WEATHER_TICKS; a new weather replaces the old one, the same weather only refreshes its timer.
 * The caster is in recovery for WEATHER_RECOVERY_TICKS (medium: it cannot act and a hit on it is a counter hit), gains
 * METER_WEATHER, and its next cast is ready WEATHER_COOLDOWN_TICKS after this one (per character, like the ability
 * cooldowns). While a weather is up, every Arcade hit by an attacker of the favoured element deals `* WEATHER_PM /
 * 1000` and one by an attacker of the counter element `* 1000 / WEATHER_PM` (exactly /1.2, not 833 pm), after the
 * element chart and before the combo scale. Both teams feel it.
 */
export const Weather = { none: 0, sun: 1, rain: 2, sandstorm: 3, gale: 4, eclipse: 5 } as const;
/** By weather kind - 1: [favoured element, its counter (null: Eclipse leaves every other element at x1.0)]. */
export const WEATHER_ELEMENTS: readonly (readonly [Element, Element | null])[] = [
  ['fire', 'water'], ['water', 'fire'], ['earth', 'air'], ['air', 'earth'], ['void', null],
];
export const WEATHER_PM = 1200;
export const WEATHER_TICKS = 500;
/**
 * Weather power (FUN-DESIGN 2.14, WP 35): the cooldown became a lockout of WEATHER_COOLDOWN_TICKS (a held key cannot
 * double-cast). A cast needs the team's weather charge (per mille, 0..WEATHER_CHARGE_FULL) full, spends all of it, and
 * the round reset empties it. Ranged heroes (HERO_STYLE since SIM_VERSION 69; a character with no style, the boss or the
 * dummy, by its primary ability kind in WEATHER_RANGED_KINDS) gain WEATHER_CHARGE_CAST per primary or secondary cast;
 * every other hero gains WEATHER_CHARGE_STEP per tick it walks or runs (a moved tick, not a dash, not blocked by a wall).
 */
export const WEATHER_COOLDOWN_TICKS = 50;
export const WEATHER_CHARGE_FULL = 1000;
export const WEATHER_CHARGE_CAST = 30;
export const WEATHER_CHARGE_STEP = 4;
export const WEATHER_RANGED_KINDS: readonly string[] = ['range', 'omni'];
export const WEATHER_RECOVERY_TICKS = 16;
export const METER_WEATHER = 50;
/**
 * Secondary effects by weather kind (FUN-DESIGN 2.14). Sun and Rain act elsewhere: the Sun cast frees every Snag rope
 * (snag.ts freeAllRoots) and, with withCrowdControl, blocks and thaws Iced (cc.ts); the Rain cast douses burning with
 * withOverTime (over-time.ts douseAllBurn). Sandstorm: a projectile spawned while it is up flies at this share of its
 * speed (per mille; shots already in flight keep theirs). Gale: every knockback set while it is up is this share
 * stronger (per mille, applied before the size weight). Both teams, Arcade only (SIM_VERSION 123). Eclipse has none.
 */
export const SANDSTORM_SHOT_SPEED_PM = 900;
export const GALE_KNOCKBACK_PM = 1100;

/**
 * Tag team (FUN-DESIGN 2.6, WP 19), in game ticks. A tag (the swap keys) needs the active character free (`isFree`, and
 * not in cast recovery) and books TAG_COOLDOWN_TICKS (Classic 250). The partner enters at the outgoing character's
 * position, facing and aim, invulnerable TAG_INVULN_TICKS (KO_ENTRANCE_INVULN_TICKS when the death auto-swap brought it
 * in), and casts its primary at once for free (the entrance attack: its cooldown is left as it was). Benched characters
 * heal REST_HEAL_PM of max HP every REST_HEAL_EVERY game ticks up to the rest cap (Classic 5 pm every 50 ticks; 10 pm in SIM_VERSION 18-21, 3 pm from 22 so a 2v2 round does not drag on), and
 * only while benched (KNOWN-BUG `rest-heal-enemy-in-play` fixed in Arcade).
 */
export const TAG_COOLDOWN_TICKS = 150;
export const TAG_INVULN_TICKS = 20;
export const KO_ENTRANCE_INVULN_TICKS = 60;
export const REST_HEAL_EVERY = 10;
export const REST_HEAL_PM = 3;

/**
 * Playfield (FUN-DESIGN 2.1, WP-arcade-playfield-bounds), in integer logical px. The Arcade arena is not the full canvas:
 * fighters, knockback, dashes, projectiles and the super band stay inside the rectangle between the top HUD (health bars,
 * round timer, hyper meters y 124-134, the weather badge plate to y 200 on a phone) and the action bar (y 640). It is
 * ARCADE_ARENA_WIDTH wide (WP 38d, SIM_VERSION 32: 1.5 screens; the view camera pans over it, `src/game/fx/arena-pan.ts`).
 * The view's own constants are asserted against these in `tests/repo/arcade-playfield-hud.test.ts`.
 * Classic keeps the legacy arena (`DEFAULT_ARENA`, y 100-720, 1280 wide).
 */
export const ARCADE_ARENA_WIDTH = 1920;
export const PLAYFIELD_INSET_TOP = 200;
export const PLAYFIELD_INSET_BOTTOM = 80;
const PLAYFIELD: Aabb = { x: 0, y: PLAYFIELD_INSET_TOP, w: ARCADE_ARENA_WIDTH, h: ARENA_HEIGHT - PLAYFIELD_INSET_TOP - PLAYFIELD_INSET_BOTTOM };
/** The one Arcade walkable rectangle (the terrain patches of FUN-DESIGN 2.15 use it too). Do not mutate. */
export function arcadePlayfield(): Aabb {
  return PLAYFIELD;
}
/** Arcade start row: fighters vertically centred in the playfield. */
export const ARCADE_START_Y = PLAYFIELD_INSET_TOP + (PLAYFIELD.h - CHARACTER_HEIGHT) / 2;
/**
 * Arcade start columns (WP 38d; closer in SIM_VERSION 149): 320 px inside a 1280 span centred in the wider arena
 * (P1 x 640, P2 x 1200, 480 px between the hero boxes; it was 160 inset, 880 apart, too far for a first exchange).
 */
export const ARCADE_SPAWN_SPAN_X = (ARCADE_ARENA_WIDTH - ARENA_WIDTH) / 2;
export const ARCADE_SPAWN_INSET = 320;
export const ARCADE_P1_START_X = ARCADE_SPAWN_SPAN_X + ARCADE_SPAWN_INSET;
export const ARCADE_P2_START_X = ARCADE_SPAWN_SPAN_X + ARENA_WIDTH - ARCADE_SPAWN_INSET - CHARACTER_WIDTH;

/**
 * Movement feel (FUN-DESIGN 2.3a, SIM_VERSION 66, Arcade only). A walking hero's velocity (`vx`/`vy`) ramps instead of
 * jumping: each tick it moves WALK_ACCEL_PM of `speed` (per mille) towards the held direction, WALK_BRAKE_PM when it
 * releases (a short slide the hero still travels) or slows, WALK_TURN_PM when it reverses (a quick turn-around).
 * Integer per mille; the step is `speed * pm / 1000`. Walls slide: a blocked diagonal keeps its free axis.
 */
export const WALK_ACCEL_PM = 350;
export const WALK_BRAKE_PM = 334;
export const WALK_TURN_PM = 700;
/** Backward walk (SIM_VERSION 67, Arcade only): the x walk target while the held x points away from the foe, per mille of forward. */
export const BACKWARD_WALK_PM = 500;
/**
 * Hero push-apart (SIM_VERSION 126, FUN-DESIGN 2.3b, Arcade only): overlapping fighters each slide this many px per game
 * tick (at most ceil(overlap / 2)) away from each other in the movement slot, so two heroes never stay stacked on one spot.
 */
export const PUSH_APART_PX = 2;
/**
 * Dash shape (SIM_VERSION 66): per dash tick (1-based, DASH_TICKS entries) the share of the DASH_SPEED_MULT step, per
 * mille. A burst that settles instead of a flat 3x speed: the six invulnerable ticks carry the speed, the end brakes.
 * It sums to 12050 (the flat dash was 12000), so the distance is the same to 0.5 percent.
 */
export const DASH_CURVE_PM: readonly number[] = [1450, 1450, 1300, 1300, 1150, 1150, 1000, 950, 800, 650, 500, 350];
/**
 * Dash cancel into an attack (SIM_VERSION 66): from dash tick DASH_ATTACK_CANCEL_FROM (1-based) a pending primary or
 * secondary press ends the dash and its recovery at once, so the attack comes out that tick.
 */
export const DASH_ATTACK_CANCEL_FROM = 10;

/**
 * Crowd control (flag withCrowdControl, SIM_VERSION 70; systems/arcade/cc.ts). Durations are game ticks (50 Hz).
 * Dazed: a mash-able stagger (DAZE_MASH_TICKS off per press, never below DAZE_MIN_TICKS left); iced: shatters on a hit
 * (ICE_SHATTER_PM extra damage per mille); downed: knockdown with WAKE_INVULN_TICKS of wake-up invulnerability and a
 * QUICK_RISE_TICKS quick rise within QUICK_RISE_WINDOW_TICKS; silenced: no casts. Grace = ticks a hit cannot break it.
 */
export const DAZE_TICKS = 50;
export const DAZE_GRACE_TICKS = 10;
export const DAZE_MASH_TICKS = 3;
export const DAZE_MIN_TICKS = 24;
export const ICED_TICKS = 30;
export const ICE_GRACE_TICKS = 8;
export const ICE_SHATTER_PM = 1250;
export const DOWN_TICKS = 30;
export const WAKE_INVULN_TICKS = 12;
export const QUICK_RISE_WINDOW_TICKS = 8;
export const QUICK_RISE_TICKS = 20;
export const SILENCE_TICKS = 60;
/** Ticks after the last CC ends before its diminishing-returns ward expires. */
export const CC_DR_RESET_TICKS = 200;

/** CC kinds (`ccStarted.kind`); 0 = none. */
/** `rooted` (5) is the dark slice: no hero applies it yet; it reuses the Snag root (`rootUntil`) and writes no status. */
export const CcKind = { none: 0, daze: 1, iced: 2, downed: 3, silenced: 4, rooted: 5, blinded: 6, frozen: 7, gusted: 8 } as const;
export type CcKindValue = (typeof CcKind)[keyof typeof CcKind];
/** Diminishing-returns buckets, 2 bits each in the ward's magnitude. */
export const CcBucket = { disorient: 0, incapacitate: 1, stun: 2, silence: 3, root: 4, blind: 5, freeze: 6, gust: 7 } as const;
/** Length of a CC root in game ticks (halved at DR level 1). */
export const CC_ROOT_TICKS = 40;
/** Length of a CC blind in game ticks (halved at DR level 1). A blinded fighter's single aimed shot is turned by CC_BLIND_DIR_OFFSET Dir8 steps (45 degrees each); no RNG. */
export const CC_BLIND_TICKS = 60;
export const CC_BLIND_DIR_OFFSET = 1;
/** Length of a CC freeze in game ticks (halved at DR level 1). A frozen fighter cannot walk, dash or attack (a hard CC); the next landed hit breaks it and deals CC_FREEZE_BREAK_PM per mille damage (integer). Dark: no hero applies it. */
export const CC_FREEZE_TICKS = 30;
export const CC_FREEZE_BREAK_PM = 1500;
/** A CC gust is a one-shot push, not a state: the victim is displaced CC_GUST_PUSH_PX px (halved at DR level 1) along the Dir8 away from the source, clamped to the arena, no damage, no status. CC_GUST_TICKS is the ticks its ward (DR) is based on. Dark: no hero applies it. */
export const CC_GUST_TICKS = 10;
export const CC_GUST_PUSH_PX = 120;
/** `ccEnded.reason`. */
export const CcEnd = { expired: 0, broken: 1, shattered: 2, thawed: 3, cleansed: 4, quickRise: 5, mashed: 6 } as const;
/** `ccResisted.reason`. */
export const CcResist = { immune: 0, busy: 1, full: 2 } as const;
/**
 * Which CC kind a hit rider applies, per ability slug (flag withCrowdControl; systems/arcade/cc.ts builds the def-index
 * table). CB1: a Tornado hit dazes (replacing its 60-tick Arcade stun); CB2 adds the water ice hits (`chilled`: only on a foe already chilled by Ice Blast, TIDE or a Puddle); CB3 adds Pax's Ground Shock (knockdown, the only host).
 */
/**
 * Freeze rider switch (default OFF, like BLEED_ENABLED; ideas/done/freeze-rider-ability-dark.md): true adds a CC_RIDERS row so a landed,
 * unguarded, non-super Kelp Lash hit freezes its victim (CcKind.frozen, CC_FREEZE_TICKS) while withCrowdControl is on. Off: readers (cc.ts, observation.ts) skip the row
 * so every sim and AI read behaves exactly as before. Kelp Lash is no ice rider, so it never overlaps the iced rows.
 */
export const FREEZE_RIDER_ENABLED: boolean = false;
export const CC_RIDERS: readonly { readonly slug: string; readonly kind: number; readonly ticks: number; readonly chilled?: boolean }[] = [
  { slug: 'tornado', kind: CcKind.daze, ticks: DAZE_TICKS },
  { slug: 'ice-blast', kind: CcKind.iced, ticks: ICED_TICKS, chilled: true },
  { slug: 'icicles', kind: CcKind.iced, ticks: ICED_TICKS, chilled: true },
  { slug: 'ice-shock', kind: CcKind.iced, ticks: ICED_TICKS, chilled: true },
  { slug: 'ground-shock', kind: CcKind.downed, ticks: DOWN_TICKS },
  { slug: 'kelp-lash', kind: CcKind.frozen, ticks: CC_FREEZE_TICKS }, // dropped by every reader while FREEZE_RIDER_ENABLED is false
];

/** Over-time kinds (flag withOverTime; systems/arcade/over-time.ts maps them to status ids 18-22). */
export const OtKind = { burning: 0, venom: 1, mending: 2, bleed: 3, static: 4 } as const;
/** Refresh rule of a re-applied over-time: add a stack (capped) and extend, or only extend. The phase anchor (`start`) is kept either way. */
export const OtRefresh = { stack: 0, extend: 1 } as const;
/** `otEnded.reason`. */
export const OtEnd = { expired: 0, cleansed: 1, broken: 2, died: 3 } as const;
export interface OtSpec {
  readonly periodTicks: number;
  readonly durationTicks: number;
  /** Per pulse, times stacks. */
  readonly amount: number;
  readonly maxStacks: number;
  readonly refresh: number;
  readonly heal: boolean;
}
/** Indexed by OtKind. */
export const OT_SPECS: readonly OtSpec[] = [
  { periodTicks: 25, durationTicks: 100, amount: 1, maxStacks: 2, refresh: OtRefresh.stack, heal: false }, // burning (1 dmg per pulse, cap 2 stacks; hot-dot-burning-cap2-flip)
  { periodTicks: 50, durationTicks: 250, amount: 2, maxStacks: 1, refresh: OtRefresh.extend, heal: false }, // venom
  { periodTicks: 75, durationTicks: 225, amount: 2, maxStacks: 1, refresh: OtRefresh.extend, heal: true }, // mending (3 pulses; arm C of hot-dot-partner-mending-retune, hot-dot-partner-mending-flip)
  { periodTicks: 25, durationTicks: 50, amount: 1, maxStacks: 2, refresh: OtRefresh.stack, heal: false }, // bleed (capped at 2 stacks, 50-tick duration; M1 arm BB, hot-dot-f1-go-live)
  { periodTicks: 30, durationTicks: 40, amount: 1, maxStacks: 1, refresh: OtRefresh.extend, heal: false }, // static (air shock: refresh, no stack; arm B of pax-2v2-hot-dot-retune, live at SIM_VERSION 170)
];
/** Which over-time a landed, unguarded, non-super hit of an ability leaves on its victim (flag withOverTime). */
export const OT_RIDERS: readonly { readonly slug: string; readonly kind: number }[] = [
  { slug: 'crimson-fire', kind: OtKind.burning },
  { slug: 'scorch-breath', kind: OtKind.burning },
  { slug: 'fire-blast', kind: OtKind.burning },
  { slug: 'slime-blast', kind: OtKind.venom },
  { slug: 'stinging-filament', kind: OtKind.venom },
  { slug: 'rock-pellet', kind: OtKind.bleed },
  { slug: 'static-mote', kind: OtKind.static },
  { slug: 'steal-health', kind: OtKind.mending },
  { slug: 'kelp-lash', kind: OtKind.mending }, // dropped unless MELEE_HOT_ENABLED (hot-dot-b2-melee-mending)
  { slug: 'strangling-branches', kind: OtKind.mending }, // dropped unless MELEE_HOT_ENABLED
  { slug: 'tentacle-lash', kind: OtKind.mending }, // dropped unless MELEE_HOT_ENABLED
];
/** Melee mending riders (sustain melee, hot-dot-b2-melee-mending): the OT_RIDERS rows of these abilities only count while MELEE_HOT_ENABLED. */
export const MELEE_HOT_SLUGS: readonly string[] = ['kelp-lash', 'strangling-branches', 'tentacle-lash'];
/** Melee mending rider switch (default ON since SIM_VERSION 166, hot-dot-f1-go-live): false drops the MELEE_HOT_SLUGS rows. */
export const MELEE_HOT_ENABLED: boolean = true;
/** Bleed rider switch (default ON since SIM_VERSION 166, hot-dot-f1-go-live): false drops every bleed row of OT_RIDERS. */
export const BLEED_ENABLED: boolean = true;
/** Static (air shock) rider switch (live since SIM_VERSION 170): false drops every static row of OT_RIDERS (Zephra's static-mote) so goldens and balance stay put. */
export const STATIC_ENABLED: boolean = true;
/**
 * Weather effects switch (default ON since SIM_VERSION 154; ideas/done/dynamic-weather-during-match.md): true lets the ambient weather
 * kind change combat. Only rule so far: during rain, every WEATHER_RAIN_BURN_TRIM_EVERY ticks a burning status loses one tick of
 * its remaining time; during wind (gale), every WEATHER_WIND_DRIFT_EVERY ticks each projectile in flight drifts one pixel sideways
 * (toward +x on an even match seed, -x on an odd one). Off: nothing reads the weather. Arcade matches set the flag `withWeather` (arcade-setup, demoMatch, sim tools).
 */
export const WEATHER_EFFECTS_ENABLED: boolean = true;
export const WEATHER_RAIN_BURN_TRIM_EVERY = 25;
export const WEATHER_WIND_DRIFT_EVERY = 5;
/** Mending (HoT) rider switch (live in Arcade since SIM_VERSION 160; Classic never sets withOverTime): false drops every mending row of OT_RIDERS (steal-health leaves its attacker mending on a landed hit) so goldens and balance stay put. */
export const HOT_ENABLED: boolean = true;
/** Tag-partner mending switch (live in Arcade since SIM_VERSION 160): true makes a mending rider heal the attacker's living tag partner instead, when the partner is hurt more (2v2 and 3v3). Only matters while HOT_ENABLED is on. */
export const HOT_PARTNER_ENABLED: boolean = true;
/** Heals (mending pulses, heal abilities, the water patch) are scaled by this per mille under venom. */
export const OT_VENOM_HEAL_PM = 500;
/** A DoT pulse never takes a hero below this many HP (it cannot KO). */
export const OT_DOT_FLOOR_HP = 1;
/** Flag on: a heal ability's instant part is scaled by this per mille, the rest arrives as mending (OT2). */
export const OT_HEAL_INSTANT_PM = 500;

/**
 * Roll to cross (FUN-DESIGN 2.7, mvc-roll-cross-slice, SIM_VERSION 149): a dash pressed while the held direction has an x
 * component toward the foe and the foe's box is within ROLL_TRIGGER_PX px (gap along x, 0 when overlapping) is a roll: the
 * 12 dash ticks (and DASH_CURVE_PM) carry the hero to ROLL_LAND_PX px beyond the foe's far edge (at most ROLL_MAX_PX of
 * travel), the hero is not invulnerable, cannot cancel into an attack, rests ROLL_RECOVERY_TICKS afterwards and its next
 * dash or roll is ready ROLL_COOLDOWN_TICKS after the start. ROLL_ENABLED false turns the roll off (a plain dash).
 */
export const ROLL_ENABLED: boolean = false;
export const ROLL_TRIGGER_PX = 90;
export const ROLL_LAND_PX = 24;
export const ROLL_MAX_PX = 320;
/** Estimate (roll-retune-measure): 36 / 240 measured 2 of 24 beyond 5pp with the roll on (shipped 22 / 120: 3 of 24). Dark. */
export const ROLL_RECOVERY_TICKS = 36;
export const ROLL_COOLDOWN_TICKS = 240;
/**
 * Super jump (FUN-DESIGN 2.7, mvc-super-jump-slice, DARK): the game is top-down with no height axis, so the MvC2 super jump
 * is a committed leap: a dash pressed with `Cmd.up` AND `Cmd.down` both held (the vertical axis cancels, the x component
 * still aims it) runs the same DASH_TICKS curve at SUPER_JUMP_SPEED_MULT_PM per mille of a dash's step (a higher arc is a
 * longer reach), is not invulnerable, cannot cancel into an attack, rests SUPER_JUMP_RECOVERY_TICKS afterwards (punishable)
 * and its next dash is ready SUPER_JUMP_COOLDOWN_TICKS after the start. SUPER_JUMP_ENABLED false: the chord is a plain dash.
 */
/** Estimates (super-jump-retune-measure, one Hard run per set): 1500 / 24 / 300 = 6 of 24 beyond 5pp (shipped 1800 / 24 / 100: 10 of 24). Still NO-GO at Hard. Dark. */
export const SUPER_JUMP_ENABLED: boolean = false;
export const SUPER_JUMP_SPEED_MULT_PM = 1500;
export const SUPER_JUMP_RECOVERY_TICKS = 24;
export const SUPER_JUMP_COOLDOWN_TICKS = 300;
/** Sum of DASH_CURVE_PM: the dash travels this per mille of one step vector. */
export const DASH_CURVE_SUM_PM = 12050;

/**
 * Apocalypse (docs/FUN-DESIGN.md "Apocalypse", ideas/done/apocalypse-core-sim-dark-slice.md; ON since SIM 155 (ideas/done/apocalypse-golive-flip.md); was OFF like ROLL_ENABLED, so
 * goldens and balance stay put): in the last APOCALYPSE_WINDOW_TICKS of a normal round (not sudden death) a Super held for
 * APOCALYPSE_HOLD_TICKS (hold live since SIM_VERSION 178, systems/arcade/apocalypse.ts) with a full meter spends it all and hits every living enemy for APOCALYPSE_DAMAGE_PM of its max life, never below 1 HP,
 * once per team per round. All values are design estimates until balance runs.
 */
export const APOCALYPSE_ENABLED: boolean = true;
export const APOCALYPSE_WINDOW_TICKS = 500;
export const APOCALYPSE_DAMAGE_PM = 350;
/** `pressUsed` bit (above CHORD_FLAG): the team already used its Apocalypse this round; the round reset clears `pressUsed`. */
export const APOCALYPSE_USED_FLAG = 1 << 16;
