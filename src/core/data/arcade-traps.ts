/**
 * Arcade Snag, trap, stage hazard and elemental ability tuning, split out of arcade.ts (pure move, no value change;
 * arcade.ts re-exports everything here). Sim data: changing a value bumps SIM_VERSION.
 */

/**
 * Snag (FUN-DESIGN 2.20, WP-snag), in game ticks and px. A rope throw that roots: the Entangling Vines melee on the
 * ARCADE_SNAG_SLOT slot of these heroes (Arcade only; Classic data unchanged), a SNAG_RANGE_PX x SNAG_WIDTH_PX box along
 * the aim, ready SNAG_COOLDOWN_TICKS after a throw. A hit roots the target SNAG_ROOT_TICKS (no walking, Dash or Charge;
 * it can still turn, aim, cast and guard); a guarding target wastes the throw. A shot of SNAG_FIRE_ABILITIES or a Sun
 * weather frees it at once. Freed or expired, the target is immune to a new root for SNAG_IMMUNE_TICKS.
 * `SnagEvent` is the `snag` event reason; the payload `id` is the target, `sourceId` the rope (rooted, guarded), the
 * fire shot or Sun caster (freed), or the target itself (expired).
 */
export const ARCADE_SNAG_SLOT: Readonly<Partial<Record<string, number>>> = { treenoc: 0, wispera: 0, curomo: 1, echo: 0 };
export const SNAG_ABILITY = 'entangling-vines';
export const SNAG_RANGE_PX = 240;
export const SNAG_WIDTH_PX = 40;
export const SNAG_COOLDOWN_TICKS = 400;
export const SNAG_ROOT_TICKS = 60;
/** Parked lever, off (NO-GO, ideas/done/stun-retune-snag-streak-levers-slice.md): root ticks left count into a new stun chain's budget. Measured: longest Snag streak 121 -> 119 Normal, 113 -> 107 Hard, target 96 missed. */
export const SNAG_ROOT_COUNTS_IN_STUN_BUDGET = false;
/** Parked lever 5 (ideas/done/stun-retune-snag-streak-levers-3-5-slice.md): when on, a capped combo gives LONG_RECOVERY_INVULN_TICKS instead of RECOVERY_INVULN_TICKS (20). Default off. */
export const LONG_RECOVERY_INVULN_ENABLED = false;
export const LONG_RECOVERY_INVULN_TICKS = 30;
/** Parked lever 3 (ideas/done/stun-retune-snag-streak-lever-3-slice.md): when on, each hit's stun ticks are scaled by SHORT_HIT_STUN_PM per mille (never under MIN_HIT_STUN_TICKS). Default off. */
export const SHORT_HIT_STUN_ENABLED = false;
export const SHORT_HIT_STUN_PM = 700;
/** Parked lever 4 (ideas/done/stun-retune-snag-streak-lever-4-slice.md): when on, a Snag root lasts SHORT_SNAG_ROOT_PM per mille of its normal ticks. Default off. */
export const SHORT_SNAG_ROOT_ENABLED = false;
export const SHORT_SNAG_ROOT_PM = 500;
/** Parked lever 6 (ideas/done/stun-retune-snag-streak-lever-6-slice.md): when on, the first damaging hit on a rooted fighter (not the Snag throw itself) ends the root (`snag` freed); the stun still applies. Default off. */
export const SNAG_ROOT_BREAKS_ON_HIT_ENABLED = false;
/** Parked lever 7 (ideas/done/stun-retune-snag-streak-lever-7-slice.md): when on, the stun a SUPER hit applies is scaled by SHORT_SUPER_STUN_PM per mille (never under MIN_HIT_STUN_TICKS). Default off. */
export const SHORT_SUPER_STUN_ENABLED = false;
export const SHORT_SUPER_STUN_PM = 700;
/** SIM_VERSION 124: a Snag lands no root on a fighter whose combo stun budget (`comboStunTotal`, live or just expired) is above this many game ticks (half COMBO_STUN_CAP_TICKS): stun then root cannot chain into a 130-tick control streak. */
export const SNAG_REFUSE_STUN_TICKS = 36;
/** WP-snag-tune: the throw also hurts, base damage before the thrower's `damagePm` (the Classic vines deal 0). */
export const SNAG_DAMAGE = 30;

export const SNAG_IMMUNE_TICKS = 75;
export const SNAG_FIRE_ABILITIES: readonly string[] = ['fireball', 'crimson-fire', 'fire-blast', 'elemental-advantage-fire-cone'];
export const SnagEvent = { rooted: 0, guarded: 1, freed: 2, expired: 3 } as const;

/**
 * Traps (WP 39, ideas/done/wp39-bomb-trap.md), game ticks and px. `Cmd.trap` plants the caster's element trap
 * TRAP_PLACE_PX ahead along its aim; it arms after TRAP_ARM_TICKS, then fires when a foe touches its TRAP_BOX_PX box
 * inflated by TRAP_TRIGGER_PX, or when its life (TRAP_LIFE_TICKS by kind, from arming) runs out. TrapKind: 1 Fire Bomb
 * (a TRAP_BLAST_PX blast), 2 Puddle (TRAP_PUDDLE_SLOW_PM walk speed, TRAP_PUDDLE_LINGER_TICKS after leaving; it stays
 * until its life ends), 3 Spike (one hit, longer stun), 4 Gust (a heavy shove, no damage). TrapReason is the
 * `trapTriggered` reason.
 */
export const TrapKind = { none: 0, fireBomb: 1, puddle: 2, spike: 3, gust: 4, moth: 5, minion: 6 } as const;
export const TrapReason = { overlap: 0, timeout: 1, doused: 2, broken: 3 } as const;
export const TRAP_PLACE_PX = 72;
export const TRAP_CAST_TICKS = 14;
export const TRAP_ARM_TICKS = 30;
/** Life after arming by TrapKind (index 0 unused). WP 39e: bomb 150 -> 120, puddle 300 -> 250, spike 200 -> 160, gust 200 -> 150. */
export const TRAP_LIFE_TICKS: readonly number[] = [0, 120, 250, 160, 150, 200];
export const TRAP_BOX_PX = 56;
export const TRAP_TRIGGER_PX = 24;
export const TRAP_BLAST_PX = 112;
export const TRAP_FIRE_DAMAGE = 22;
export const TRAP_SPIKE_DAMAGE = 18;
/**
 * WP 39e: a Fire Bomb or Spike hit is the base times the owner race's Arcade damagePm, floored at this many HP before the
 * element chart, weather and combo scale (Sindarosa's and Rokcore's damagePm of 650/690 left their traps at 13 to 14 per hit).
 */
export const TRAP_HIT_FLOOR = 20;
/**
 * SIM_VERSION 128: a Fire Bomb or Spike hit takes at most this much of the owner race's damagePm (`min(damagePm, TRAP_PM_CAP)`).
 * Umbrel's 2032 made its Spike 39.4 HP a hit, 13.2 to 15.1% of its damage (next trap owner 5.7 to 8.1%); 1540 is just above
 * Kindrel's 1537, so only Umbrel is capped (a fire or earth hero's damagePm above it is a test failure).
 */
export const TRAP_PM_CAP = 1540;
export const TRAP_SPIKE_STUN_TICKS = 36;
/** WP 39e: 600 -> 500 (half speed) and a 40 -> 60 tick linger. */
export const TRAP_PUDDLE_SLOW_PM = 500;
export const TRAP_PUDDLE_LINGER_TICKS = 60;
/** WP 39e: 224 (a heavy hit's knockback, 105 px) -> 288, about 171 px: one wall bounce from mid-arena. */
export const TRAP_GUST_KB_Q4 = 288;
export const TRAP_COOLDOWN_TICKS = 500;
export const TRAP_TEAM_MAX = 2;
export const TRAP_MIN_GAP_PX = 64;

/**
 * Grave Tusks (Pax slot 3, ideas/brainstorm/signature-slot3-pax.md, docs/design/signature-traps.md; LIVE since SIM_VERSION 167, was dark: nothing used it while this
 * is false). Flag on: Pax's Spike (TrapKind.spike, unchanged) does TUSK_DAMAGE and a TUSK_STUN_TICKS stun (hit def TRAP_TUSK_DEF),
 * lives TUSK_LIFE_TICKS after arming, has a TUSK_COOLDOWN_TICKS cooldown and a cap of TUSK_TEAM_MAX live traps. Estimates.
 */
export const GRAVE_TUSKS_ENABLED = true;
export const TUSK_OWNER = 'pax';
export const TUSK_DAMAGE = 20;
export const TUSK_STUN_TICKS = 70;
export const TUSK_LIFE_TICKS = 160;
export const TUSK_COOLDOWN_TICKS = 700;
export const TUSK_TEAM_MAX = 1;

/**
 * Brine Leech (Curomo slot 3, ideas/done/signature-slot3-curomo.md, docs/design/signature-traps.md; live since SIM_VERSION 165). Flag on: Curomo's Puddle (TrapKind.puddle, unchanged) becomes a leech: once armed it steps toward the foe each tick at
 * LEECH_SPEED_PM per mille of its owner's speed, latches on overlap for LEECH_LATCH_TICKS (the Puddle slow, LEECH_DRIP_HP per
 * LEECH_DRIP_TICKS, at most LEECH_MAX_HP drips of hp so the latch ends early at 12 hp), and dies when its host lands a hit, on Cleanse or
 * fire, or after TRAP_LIFE_TICKS-style LEECH_LIFE_TICKS. Cooldown LEECH_COOLDOWN_TICKS. Estimates. While latched the host walks at
 * LEECH_SLOW_PM per mille (a 30% slow, stun.ts trapSlowPm) instead of the Puddle's TRAP_PUDDLE_SLOW_PM.
 */
export const BRINE_LEECH_ENABLED = true;
export const LEECH_OWNER = 'curomo';
export const LEECH_SPEED_PM = 700;
/** Walk speed per mille of a hero a Brine Leech is latched on (30% slow). Estimate. */
export const LEECH_SLOW_PM = 700;
export const LEECH_LATCH_TICKS = 150;
export const LEECH_DRIP_TICKS = 10;
export const LEECH_DRIP_HP = 1;
export const LEECH_MAX_HP = 12;
export const LEECH_LIFE_TICKS = 250;
export const LEECH_COOLDOWN_TICKS = 600;
/** hp Curomo pays to cast a Brine Leech (never drops him below 1). Estimate. */
export const LEECH_TITHE_HP = 5;

/**
 * Ashen Maw (Sindarosa slot 3, ideas/done/signature-slot3-sindarosa.md, docs/design/signature-traps.md; LIVE since SIM_VERSION 167, was dark: nothing used it while this
 * is false). Flag on: Sindarosa plants a Spike (TrapKind.spike, unchanged) that deals MAW_DAMAGE, roots the foe MAW_ROOT_TICKS (the Snag root)
 * and burns it (applyOt, needs withOverTime); cooldown MAW_COOLDOWN_TICKS, life MAW_LIFE_TICKS after arming. Estimates.
 */
export const ASH_MAW_ENABLED = true;
export const MAW_OWNER = 'sindarosa';
export const MAW_DAMAGE = 18;
export const MAW_ROOT_TICKS = 60;
export const MAW_LIFE_TICKS = 160;
export const MAW_COOLDOWN_TICKS = 550;

/**
 * Lava Crack (Lavax slot 3, ideas/done/signature-slot3-lavax.md, docs/design/signature-traps.md; LIVE since SIM_VERSION 167, was dark: nothing used it while this
 * is false). Flag on: Lavax's Fire Bomb (TrapKind.fireBomb, unchanged) has a LAVA_TEAM_MAX cap, cooldown LAVA_COOLDOWN_TICKS and life
 * LAVA_LIFE_TICKS after arming; on trigger (touch or timeout) it erupts (TRAP_FIRE_DAMAGE, the TRAP_BLAST_PX blast, burning via applyOt,
 * needs withOverTime) and leaves a lava pool in the same slot (a fireBomb entry with armAt -1, endAt the pool end) that costs
 * LAVA_POOL_DRIP_HP per LAVA_POOL_DRIP_TICKS for LAVA_POOL_TICKS to a foe standing in it (not guarding, not invulnerable, never below 1 hp). Estimates.
 */
export const LAVA_CRACK_ENABLED = true;
export const LAVA_OWNER = 'lavax';
export const LAVA_TEAM_MAX = 1;
export const LAVA_COOLDOWN_TICKS = 600;
export const LAVA_LIFE_TICKS = 120;
export const LAVA_POOL_TICKS = 100;
export const LAVA_POOL_DRIP_TICKS = 10;
export const LAVA_POOL_DRIP_HP = 1;

/**
 * Bloat Slime (Ishimi slot 3, ideas/brainstorm/signature-slot3-ishimi.md, docs/design/signature-traps.md; live since SIM_VERSION 158, Arcade only; was dark while
 * the flag was false). Flag on: Ishimi's Puddle (TrapKind.puddle, unchanged) has cooldown SLIME_COOLDOWN_TICKS and life SLIME_LIFE_TICKS after arming;
 * on touch it bursts: a foe in the SLIME_SPLASH_PX square is slowed SLIME_SLOW_TICKS (50%, the Puddle slow) and the slot becomes a sticky floor
 * (a puddle entry with armAt -1, endAt the floor end) that keeps a foe standing in it slowed for SLIME_LINGER_TICKS. Timeout just dries up. Estimates.
 */
export const BLOAT_SLIME_ENABLED = true;
export const SLIME_OWNER = 'ishimi';
export const SLIME_LIFE_TICKS = 250;
export const SLIME_COOLDOWN_TICKS = 500;
export const SLIME_SLOW_PCT = 50;
export const SLIME_SLOW_TICKS = 120;
export const SLIME_LINGER_TICKS = 60;
export const SLIME_SPLASH_PX = 112;

/**
 * Ember Moth (TrapKind.moth 5, ideas/brainstorm/summon-temporary-minions.md; DARK: nothing in the sim uses it yet, flag withSummons).
 * Life TRAP_LIFE_TICKS[5] = 200; a later slice chases a foe MOTH_STEP_PX per tick and bursts for MOTH_DAMAGE in a MOTH_BLAST_PX blast.
 * Minion tuning lives in arcade-minions.ts (reference only).
 */
export const MOTH_BLAST_PX = 56;
export const MOTH_DAMAGE = 20;
export const MOTH_STEP_PX = 4;

/**
 * Stage hazards (SIM_VERSION 54, ideas/brainstorm/stage-selection-hazards.md, systems/arcade/hazard.ts), game ticks and
 * px. One telegraphed hazard of the stage's element at a time, the first HAZARD_FIRST_TICKS into each round's fight, then
 * HAZARD_PERIOD_TICKS plus up to HAZARD_JITTER_TICKS (seeded) after the last one ends. Each warns for HAZARD_WARN_TICKS,
 * then is active for HAZARD_ACTIVE_TICKS (by kind, 1 fire .. 4 air). Fire: a lava vent flares in one of HAZARD_LAVA_LANES
 * fixed vertical lanes (HAZARD_LAVA_W wide) and burns whoever stands in it on the strike tick; earth: a rockfall square of
 * HAZARD_ROCK_PX on a seeded team's fighter (where it stood at the warning) hits whoever is under it on the strike tick;
 * water: a tide drifts both fighters HAZARD_TIDE_PX per tick; air: a gust band HAZARD_GUST_H tall nudges fighters in it
 * HAZARD_GUST_PX per tick, HAZARD_GUST_AIR_PX while airborne (dashing or knocked back). Damage is HAZARD_DAMAGE_PM of max
 * HP (by kind), never below 1 HP left (a hazard never KOs), and skips invulnerable fighters.
 */
export const HAZARD_FIRST_TICKS = 400;
export const HAZARD_WARN_TICKS = 50;
/** The earth rockfall warns longer (a fighter needs ~100 px to clear the square), see hazardWarnTicks. */
export const HAZARD_EARTH_WARN_TICKS = 100;
/** The warning length of hazard `kind` (1 fire .. 4 air) in game ticks. */
export const hazardWarnTicks = (kind: number): number => (kind === 3 ? HAZARD_EARTH_WARN_TICKS : HAZARD_WARN_TICKS);
export const HAZARD_PERIOD_TICKS = 650;
export const HAZARD_JITTER_TICKS = 200;
export const HAZARD_ACTIVE_TICKS: readonly number[] = [0, 20, 150, 20, 100];
export const HAZARD_DAMAGE_PM: readonly number[] = [0, 40, 0, 50, 0];
export const HAZARD_LAVA_LANES = 5;
export const HAZARD_LAVA_W = 96;
export const HAZARD_ROCK_PX = 112;
export const HAZARD_TIDE_PX = 1;
export const HAZARD_GUST_H = 120;
export const HAZARD_GUST_PX = 1;
export const HAZARD_GUST_AIR_PX = 4;

/**
 * Elemental ability (FUN-DESIGN 2.24, SIM_VERSION 39): one always-ready button per hero, chosen by its element, on its own
 * cooldown (no meter). Fire (Ember) deals ELEMENTAL_DAMAGE_PM per mille damage, earth (Stoneskin) takes ELEMENTAL_ARMOR_PM
 * per mille, air (Gale) walks at ELEMENTAL_SPEED_PM, each for ELEMENTAL_TICKS game ticks; water (Cleanse) is instant and
 * ends its roots and slows. Void heroes (the training dummy and the World Tour's final boss) have none.
 */
export const ELEMENTAL_TICKS = 250;
/** By element kind (0 none, 1 fire, 2 water, 3 earth, 4 air, 5 void; 0 = no ability): the cooldown in game ticks. */
export const ELEMENTAL_COOLDOWN_TICKS: readonly number[] = [0, 1750, 1250, 1750, 1750, 0];
/** The common Cleanse slot (ideas/in-progress/elemental-cleanse.md): every hero, cooldown 10 s in game ticks. */
export const CLEANSE_COOLDOWN_TICKS = 500;
/** Support cast (partner Cleanse, support slice D): the caster is not `isFree` for this many ticks and so open to hits. */
export const SUPPORT_CAST_TICKS = 20;
/** Entry boost (support slice C): a partner cast arms the bench partner; the boost expires this many ticks after the cast. */
export const ENTRY_BOOST_EXPIRE_TICKS = 500;
/** The one boost kind so far (shield): extra entrance invulnerability, in game ticks, added on top of the tag entrance's own. */
export const ENTRY_BOOST_SHIELD_TICKS = 30;
/**
 * Bench heal (support slice B, estimates): the active hero heals its living bench partner by SUPPORT_HEAL_PM per mille of the
 * partner's max HP (halved while the partner is above SUPPORT_HEAL_HALVE_ABOVE_PM of max HP), never above its `restCap`, on the
 * team's shared support pool for SUPPORT_HEAL_COOLDOWN_TICKS (8 s).
 */
export const SUPPORT_HEAL_PM = 250;
export const SUPPORT_HEAL_HALVE_ABOVE_PM = 700;
export const SUPPORT_HEAL_COOLDOWN_TICKS = 400;
export const ELEMENTAL_DAMAGE_PM = 1250;
export const ELEMENTAL_ARMOR_PM = 800;
export const ELEMENTAL_SPEED_PM = 1300;
/** Player-facing names by element kind (never the word for the mechanic itself). */
export const ELEMENTAL_NAMES: readonly string[] = ['', 'Ember', 'Cleanse', 'Stoneskin', 'Gale', ''];

/**
 * Rime Urchin (Morblass slot 3, ideas/done/signature-slot3-morblass.md; live since SIM_VERSION 163). Flag on: Morblass plants a
 * Spike variant (TrapKind.spike, unchanged) that deals URCHIN_DAMAGE (no TRAP_HIT_FLOOR) and plain hit-stun URCHIN_STUN_TICKS (hit def TRAP_URCHIN_DEF,
 * guardable); life URCHIN_LIFE_TICKS after arming, cooldown URCHIN_COOLDOWN_TICKS. Fire douses it instantly like the Puddle. Estimates.
 */
export const RIME_URCHIN_ENABLED = true;
export const URCHIN_OWNER = 'morblass';
export const URCHIN_DAMAGE = 12;
export const URCHIN_STUN_TICKS = 36;
export const URCHIN_LIFE_TICKS = 160;
export const URCHIN_COOLDOWN_TICKS = 550;

/**
 * Resonance Chime (Echo slot 3, ideas/brainstorm/signature-slot3-echo.md; live since SIM_VERSION 163). Flag on: Echo's Gust
 * (TrapKind.gust, unchanged kind) rings twice: the first ring (touch or timeout with a foe in the trigger box) deals CHIME_DAMAGE (hit def
 * TRAP_CHIME_DEF, guardable, no knockback); the slot then stays as stage 2 (armAt -1, endAt = ring 1 + CHIME_RING_GAP_TICKS) and rings again on
 * `endAt` over a square CHIME_RING2_PM per mille as wide, dealing CHIME_DAMAGE more unless the foe left, guards or is invulnerable. Life
 * CHIME_LIFE_TICKS after arming, cooldown CHIME_COOLDOWN_TICKS. Fire douses it like the Gust. Estimates.
 */
export const RESONANCE_CHIME_ENABLED = false;
export const CHIME_OWNER = 'echo';
export const CHIME_DAMAGE = 14;
export const CHIME_RING_GAP_TICKS = 50;
export const CHIME_RING2_PM = 1500;
export const CHIME_LIFE_TICKS = 150;
export const CHIME_COOLDOWN_TICKS = 500;

/**
 * Stone Shell (Rokcore slot 3, ideas/brainstorm/signature-slot3-rokcore.md; live since SIM_VERSION 163). Flag on: Rokcore's
 * Spike (TrapKind.spike, unchanged kind) becomes a shell that deals no damage, follows its owner SHELL_FRONT_PX ahead along the owner's facing
 * once armed, and ends every foe shot that overlaps it (`projectileBlocked`). It breaks (TrapReason.broken) once blocked shots have dealt
 * SHELL_HP damage, else expires SHELL_LIFE_TICKS after arming; cooldown SHELL_COOLDOWN_TICKS, one live shell per team. The remaining hp is
 * stored in the slot's `armAt` as -hp (an armed shell never reads it as a time). Estimates.
 */
export const STONE_SHELL_ENABLED = false;
export const SHELL_OWNER = 'rokcore';
export const SHELL_HP = 40;
export const SHELL_LIFE_TICKS = 300;
export const SHELL_COOLDOWN_TICKS = 650;
export const SHELL_FRONT_PX = 56;
export const SHELL_TEAM_MAX = 1;

/**
 * Dust Devil (dark slice, ideas/done/signature-slot3-cyclonius-dark.md): with `DUST_DEVIL_ENABLED` on, Cyclonius's slot-3 Gust (TrapKind.gust,
 * unchanged kind) becomes a whirl that drifts DEVIL_STEP_PX per axis toward the foe (plus a DEVIL_SWAY_PX sideways sway that flips every 16
 * ticks), shoves a touching foe with light knockback every DEVIL_SHOVE_TICKS ticks (no damage; a guarding or invulnerable foe is skipped) and
 * expires DEVIL_LIFE_TICKS after arming; cooldown DEVIL_COOLDOWN_TICKS. Foe shots that overlap it end on it and take DEVIL_HP damage to kill it
 * (TrapReason.broken); the hp is stored in the slot's `armAt` as -hp. Estimates.
 */
export const DUST_DEVIL_ENABLED = true;
export const DEVIL_OWNER = 'cyclonius';
export const DEVIL_HP = 10;
export const DEVIL_LIFE_TICKS = 200;
export const DEVIL_COOLDOWN_TICKS = 650;
export const DEVIL_SHOVE_TICKS = 40;
export const DEVIL_STEP_PX = 2;
export const DEVIL_SWAY_PX = 1;

/**
 * Ember Flutter (live since SIM_VERSION 156, Arcade only; built in ideas/done/signature-slot3-fiara-dark.md; the design row is the Ember Moth): with `EMBER_FLUTTER_ENABLED` on, Fiara's
 * slot-3 Fire Bomb (TrapKind.fireBomb, unchanged kind; separate from the withSummons TrapKind.moth) flutters FLUTTER_STEP_PX per axis toward the
 * foe, bursts for FLUTTER_DAMAGE in a FLUTTER_BLAST_PX square when the foe touches that square or FLUTTER_LIFE_TICKS after arming, and any foe
 * shot that overlaps it pops it early (TrapReason.broken) for FLUTTER_HALF_DAMAGE in a FLUTTER_HALF_BLAST_PX square. Cooldown FLUTTER_COOLDOWN_TICKS.
 * A Water hero's shot douses it (TrapReason.doused, no burst). Casting costs Fiara FLUTTER_TITHE_HP (never below 1 hp). Estimates.
 */
export const EMBER_FLUTTER_ENABLED = true;
/** hp Fiara pays to cast the Ember Flutter, never below 1 (as LEECH_TITHE_HP). Estimate. */
export const FLUTTER_TITHE_HP = 5;
export const FLUTTER_OWNER = 'fiara';
export const FLUTTER_STEP_PX = 3;
export const FLUTTER_BLAST_PX = 56;
export const FLUTTER_HALF_BLAST_PX = 28;
export const FLUTTER_DAMAGE = 20;
export const FLUTTER_HALF_DAMAGE = 10;
export const FLUTTER_LIFE_TICKS = 200;
export const FLUTTER_COOLDOWN_TICKS = 500;

/**
 * Gnarlroot (dark slice, ideas/done/signature-slot3-treenoc-dark.md): with `GNARLROOT_ENABLED` on, Treenoc's slot-3 Spike (TrapKind.spike,
 * unchanged kind) is a rooted sapling. It never moves; from its arming tick every GNARL_WHIP_TICKS it whips a foe within GNARL_REACH_PX
 * (a square of that side around it) for GNARL_DAMAGE (hit def TRAP_URCHIN_DEF, no TRAP_HIT_FLOOR) with light knockback, and from the second
 * whip on a foe that lingered is also Snag-rooted. A fire hit shortens its life to GNARL_BURN_TICKS (ends `timeout`); a Cleanse already frees the root.
 * Life GNARL_LIFE_TICKS after arming, cooldown GNARL_COOLDOWN_TICKS, team cap TRAP_TEAM_MAX (2). Lingers rule: a landed whip roots only if the same foe was also in
 * reach at this sapling's previous whip (a hidden StatusId.gnarlMark on the foe, trap-gnarl.ts). Estimates.
 */
export const GNARLROOT_ENABLED = false;
export const GNARL_OWNER = 'treenoc';
export const GNARL_REACH_PX = 140;
export const GNARL_DAMAGE = 8;
export const GNARL_WHIP_TICKS = 50;
export const GNARL_LIFE_TICKS = 300;
export const GNARL_COOLDOWN_TICKS = 700;
export const GNARL_BURN_TICKS = 40;
