import { Cmd, type Command } from '../../sim/commands';

/**
 * Tables and threat geometry of the Arcade AI layer (`ArcadeTactics`, FUN-DESIGN 2.11, WP-arcade-ai-personalities).
 * Deliberately not re-exported by the scripted-ai barrel, so the bundle inlines them and only tests import them by path.
 */

/** Difficulty levels: rows of ARCADE_AI_KNOBS. */
export const AI_EASY = 0;
export const AI_NORMAL = 1;
export const AI_HARD = 2;
export type ArcadeAiLevel = typeof AI_EASY | typeof AI_NORMAL | typeof AI_HARD;

/**
 * Wraith blind (idea archon-wraith-invisible), built dark: when on, the AI does not see through a translucent foe's shimmer,
 * so it makes no aimed attack (primary or secondary, Snag throw included) at it; it still moves and defends.
 */
export const ARCADE_AI_TRANSLUCENT_BLIND_ON = false;

/**
 * Ishimi slime vs ranged (idea ishimi-slime-vs-ranged-dark-1223), built dark: when on, Ishimi's AI also plants Bloat Slime while the foe
 * stands beyond the 112 px splash square but within ARCADE_AI_SLIME_RANGED_PX, so she uses her kit against zoners. Off: byte-identical.
 */
export const ARCADE_AI_SLIME_RANGED_ON = false;
/** Outer edge of the ranged slime band, px (centre to centre). Estimate; the flip needs a balance measure. */
export const ARCADE_AI_SLIME_RANGED_PX = 300;

/**
 * Hard AI no sidestep (idea hard-ai-no-sidestep-dark), built dark: when on, a Hard AI's dodge dash goes toward the foe
 * instead of the `sidestepBit` side step. Measurement only; never committed on.
 */
export const ARCADE_AI_HARD_NO_SIDESTEP_ON = false;

/**
 * Hard AI no still dodge (idea hard-ai-dash-avoid-flag), built dark: when on, a Hard AI's dodge plan does not dash for a
 * shot that is not yet in flight (zero velocity: a cast still winding up or a melee box), so Hard avoidance reacts only
 * to moving projectiles. Measurement only; never committed on.
 */
export const ARCADE_AI_HARD_NO_STILL_DODGE_ON = false;

/**
 * Standing still, pressing into walls and pacing behind rocks (idea computer-opponent-stands-still-1227), live since SIM_VERSION 185: four
 * switches, read through `standStillFixes` (arcade-stand-still.ts has the rules). They went on together after a balance measure.
 * Buff walk: a hero whose first ability is a buff, heal, omni or debuff walks to where its second one lands (Echo, Pax, Ishimi, Morblass, Fiara, Rokcore).
 */
export const ARCADE_AI_BUFF_WALK_ON: boolean = true;
/** Hard's wall hold strikes a pinned foe that is in a strike's real reach, holds only there, and drops a step into a wall. */
export const ARCADE_AI_WALL_REACH_ON: boolean = true;
/** The step away before a Snag throw goes where the wall leaves room for it. */
export const ARCADE_AI_SNAG_ROOM_ON: boolean = true;
/** The walk round a rock skips a side the hero is too big for; with no side left it stops walking into the rock and shoots on. */
export const ARCADE_AI_ROCK_ROOM_ON: boolean = true;
/** Buff walk: px inside the edge of the press test or the firing line where the walk ends. Estimate. */
export const ARCADE_AI_BUFF_WALK_EDGE_PX = 12;
/** Buff walk: a hero with a shot walks in from beyond this centre distance, px. Estimate. */
export const ARCADE_AI_BUFF_WALK_FAR_PX = 480;

/**
 * Hard AI move-off bitmask (idea hard-ai-spread, slice A), built dark: each set bit disables one Hard-only movement piece.
 * Measurement only; 0 is the shipped behaviour. The swept rock slide is deliberately not a bit.
 */
export const HARD_MOVE_FOOTSIES = 1;
export const HARD_MOVE_WALL_HOLD_STEP = 2;
export const HARD_MOVE_STEP_APART = 4;
export const HARD_MOVE_BACK_OFF = 8;
export const ARCADE_AI_HARD_MOVE_OFF = 0;

/** Easy opening grace (SIM_VERSION 97, QA r110 #12): Easy drops these offensive bits for this many ticks after each round's FIGHT (3.5 s). */
export const ARCADE_AI_EASY_OPENING_TICKS = 175;
export const ARCADE_AI_EASY_OPENING_MASK: Command =
  Cmd.primary | Cmd.secondary | Cmd.charge | Cmd.trap | Cmd.weather | Cmd.elemental | Cmd.super;
/** True while an Easy agent is inside its opening grace; `openAt` is the first fight tick (a -1000 sentinel: no grace). */
export function easyOpening(level: ArcadeAiLevel, tick: number, openAt: number): boolean {
  return level === AI_EASY && tick - openAt < ARCADE_AI_EASY_OPENING_TICKS;
}

/** Easy "slow fingers" (SIM_VERSION 105): a wanted primary or secondary press passes only after this many wanting ticks (measurement-tuned: 55 meets the Easy targets; 30 was the plan estimate). */
export const ARCADE_AI_EASY_READY_DELAY = 55;
/** True when `wanted` ticks of wanting a slot (this one included) reach the Easy delay. */
export function easyPaceReady(wanted: number): boolean {
  return wanted >= ARCADE_AI_EASY_READY_DELAY;
}

/** Personalities (FUN-DESIGN 2.11 table; Tagger waits for WP-arcade-tag): rows of ARCADE_AI_STYLES. */
export const RUSHDOWN = 0;
export const ZONER = 1;
export const TURTLE = 2;
export type Style = typeof RUSHDOWN | typeof ZONER | typeof TURTLE;

/** Defence plans, in the order ARCADE_AI_STYLES gives their rates; NO_PLAN when the draw falls past all three. */
export const PARRY = 0;
export const DODGE = 1;
export const GUARD = 2;
export const NO_PLAN = 3;

type Knobs = readonly [number, number, number, number, number, number, number, number];

/**
 * Per level: [0] reaction min and [1] spread (`W.tick` ticks: min plus a draw below the spread, means 24, 14 and 8),
 * [2..4] the parry, dodge and guard scales (pm of the personality's rates; Easy never parries), [5] the parry timing
 * spread (the press comes 2 plus a draw below it game ticks before the hit; PARRY_TICKS is the window, so Normal whiffs
 * 2 in 9 and Hard never) and [6] the spacing dash rate (pm per tick). The combo cap is `1 + 2 * level` (1, 3, 5) and
 * Easy never supers; [7] is the guard-reflex rate (pm of threats; WP-arcade-ai-smarter). The scales above 1000 (Hard) leave a plan almost every threat (Normal acts on about 80%, Easy
 * on 30%).
 */
export const ARCADE_AI_KNOBS: readonly [Knobs, Knobs, Knobs] = [
  [20, 9, 0, 300, 300, 10, 10, 0],
  [10, 9, 800, 900, 900, 9, 25, 30],
  [4, 3, 1100, 1100, 1100, 6, 50, 900],
];

type Rates = readonly [parry: number, dodge: number, guard: number];

/** Per personality: parry, dodge and guard rates (pm) on a seen threat, before the level's scales. */
export const ARCADE_AI_STYLES: readonly [Rates, Rates, Rates] = [
  [300, 500, 100],
  [500, 300, 100],
  [400, 100, 400],
];

/**
 * Defence fatigue (SIM_VERSION 80): each defended threat in a row (a plan other than NO_PLAN, at most one per
 * ARCADE_AI_FATIGUE_WINDOW game ticks so a fast shooter does not stack it) takes 120 pm off every plan scale, down to the
 * level's floor (Easy none). A hit on the hero (Hard: a hit that stuns it, so guard chip and damage over time keep the count; Easy and Normal: any HP drop), or ARCADE_AI_FATIGUE_RESET_TICKS ticks without a threat, resets it, and the
 * guard reflex stays off from ARCADE_AI_FATIGUE_REFLEX_MAX defended threats on. Lone shots are still answered, a sustained
 * volley is not (the Hard AI answered about 99% of shots, which let melee through and ranged heroes starve).
 */
export const ARCADE_AI_FATIGUE_WINDOW = 50;
export const ARCADE_AI_FATIGUE_RESET_TICKS = 150;
export const ARCADE_AI_FATIGUE_STEP_PM = 120;
export const ARCADE_AI_FATIGUE_REFLEX_MAX = 3;
export const ARCADE_AI_FATIGUE_FLOOR_PM: readonly [number, number, number] = [1000, 500, 400];

/** The plan scale (pm of 1000) after `n` consecutive defended threats at `level`. */
export function fatigueScale(level: ArcadeAiLevel, n: number): number {
  return Math.max(ARCADE_AI_FATIGUE_FLOOR_PM[level], 1000 - ARCADE_AI_FATIGUE_STEP_PM * n);
}

/**
 * Kit use (C1, SIM_VERSION 81): what an ability slot does for the Arcade layer. `omni` rings press only with the foe inside
 * ARCADE_AI_KIT_OMNI_PX, `heal` only below ARCADE_AI_KIT_HEAL_BELOW_PM and with no shot on the way, a backward `hop` (Skitter)
 * only to leave a close foe or a wall, a damage-`hide` (Molten Hide) only against a foe inside ARCADE_AI_KIT_HIDE_PX, a forward `lunge` (Tusk Gore, Stoop; SIM_VERSION 173) is pressed on Hard
 * only with the edge gap in ARCADE_AI_KIT_LUNGE_MIN_PX..MAX_PX and the foe within ARCADE_AI_KIT_LUNGE_BAND_PX of the lane (`lungeLane`).
 */
export type KitKind = 'none' | 'omni' | 'heal' | 'hop' | 'hide' | 'lunge';
export const ARCADE_AI_KIT_LUNGE_MIN_PX = 50;
export const ARCADE_AI_KIT_LUNGE_MAX_PX = 200;
export const ARCADE_AI_KIT_LUNGE_BAND_PX = 50;
export const ARCADE_AI_KIT_OMNI_PX = 160;
export const ARCADE_AI_KIT_HEAL_BELOW_PM = 550;
export const ARCADE_AI_KIT_HOP_PX = 140;
export const ARCADE_AI_KIT_CORNER_PX = 80;
export const ARCADE_AI_KIT_CORNER_FOE_PX = 240;
export const ARCADE_AI_KIT_HIDE_PX = 200;

/** Normal's combo cap and confirm reaction (ARCADE_AI_KNOBS row 1). */
export const ARCADE_AI_COMBO_CAP = 3;
export const ARCADE_AI_REACTION_MIN = 10;
export const ARCADE_AI_REACTION_SPREAD = 9;
/**
 * Threat look-ahead, and how many game ticks before the hit a dodge dash and a guard start (the parry's press comes from
 * its draw): the shot then meets the dash's invulnerable ticks, and the guard holds before any parry window could open.
 */
export const ARCADE_AI_LOOKAHEAD = 40;
/** Wall hold (SIM_VERSION 85, Hard only): a foe whose box is within this many px of a side wall counts as pinned. */
export const ARCADE_AI_WALL_NEAR_PX = 48;
/** Melee wall hold keeps holding this long without an HP change (3x the 400-tick staleness gate; SIM_VERSION 152). */
export const ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS = 1200;
/** Wall hold: the gap (box edge to box edge) a melee Hard hero keeps from a foe at a wall. */
export const ARCADE_AI_WALL_HOLD_MELEE_PX = 32;
/** Wall hold: the gap a ranged Hard hero keeps from a foe at a wall. */
export const ARCADE_AI_WALL_HOLD_RANGED_PX = 144;
/** Wall hold: hysteresis; inside `hold - slack .. hold` the hero stands still, below it backs off. */
export const ARCADE_AI_WALL_HOLD_SLACK_PX = 16;
export const ARCADE_AI_DODGE_AT = 7;
export const ARCADE_AI_GUARD_AT = 20;
/**
 * Tag (FUN-DESIGN 2.6, WP-arcade-tag): free, with no threat and the tag ready, the AI tags its partner in when its own
 * HP is below ARCADE_AI_TAG_BELOW_PM per mille and the partner's is more than ARCADE_AI_TAG_MARGIN_PM above it.
 */
export const ARCADE_AI_TAG_BELOW_PM = 350;
export const ARCADE_AI_TAG_MARGIN_PM = 250;
/** Rushdown dashes in when the opponent is farther than this (top-left to top-left, |dx| + |dy|, px). */
export const ARCADE_AI_FAR_PX = 360;


/**
 * Super jump use (mvc-super-jump-ai-slice, DARK): the AI leaps (dash with Cmd.up and Cmd.down held) only with this on AND the sim's
 * SUPER_JUMP_ENABLED true. A foe farther than ARCADE_AI_SUPER_JUMP_MIN_PX (beyond a plain dash's reach, estimate) and within
 * ARCADE_AI_SUPER_JUMP_MAX_PX (1.8x of it, SUPER_JUMP_SPEED_MULT_PM) along x, and within ARCADE_AI_SUPER_JUMP_LANE_PX along y.
 */
export const ARCADE_AI_SUPER_JUMP_ON: boolean = false;
export const ARCADE_AI_SUPER_JUMP_MIN_PX = 300;
export const ARCADE_AI_SUPER_JUMP_MAX_PX = 540;
export const ARCADE_AI_SUPER_JUMP_LANE_PX = 60;
/**
 * Gentler leap trigger (super-jump-ai-gentler-dark; the first measurement, with Normal and Hard leaping at a 120 px lane at any
 * tick, moved 11 of 24 heroes beyond 5pp): Hard only, and only in the first ARCADE_AI_SUPER_JUMP_WINDOW_TICKS of every
 * ARCADE_AI_SUPER_JUMP_PERIOD_TICKS ticks (`view.tick % period`, about 1 in 6).
 */
export const ARCADE_AI_SUPER_JUMP_MIN_LEVEL: ArcadeAiLevel = AI_HARD;
export const ARCADE_AI_SUPER_JUMP_PERIOD_TICKS = 150;
export const ARCADE_AI_SUPER_JUMP_WINDOW_TICKS = 25;
/** Fire chance per qualifying tick, per mille (super-jump-global-ai-trigger-1223): one seeded draw from the AI stream; 1000 = always, no draw. */
export const ARCADE_AI_SUPER_JUMP_CHANCE_PM: number = 20;
/**
 * Roll behind the foe (roll-ai-dark, DARK): the AI dashes toward a foe within the sim's ROLL_TRIGGER_PX only with this on AND the
 * sim's ROLL_ENABLED true; the dash is then a roll that lands behind the foe. The foe must also be within ARCADE_AI_ROLL_LANE_PX
 * along y (centre to centre, estimate).
 */
export const ARCADE_AI_ROLL_ON: boolean = false;
export const ARCADE_AI_ROLL_LANE_PX = 80;

/**
 * Counter-swap (counter-swap-ai-dark, DARK): Normal and Hard tag out of block-stun only with this on AND the sim's
 * COUNTER_SWAP_ENABLED true. Easy never does.
 */
export const ARCADE_AI_COUNTER_SWAP_ON: boolean = false;

/**
 * Hard ease (hard-ai-ease-flag-slice, DARK): Hard parries, dodges and guards nearly every ranged shot yet never defends against
 * projectile-less explosion-melee heroes, a 47-53pp 1v1 spread. With this on, `knobsFor` and `fatigueFloor`
 * (arcade-ai-ease.ts) give Hard the eased row and floor below; Easy and Normal never change. Live since SIM_VERSION 172 (candidate A2, ideas/done/hard-ai-spread-slice-c-1221.md: Hard 1v1 sd 24.3 to 12.4).
 */
export const ARCADE_AI_HARD_EASE_ON: boolean = true;
export const ARCADE_AI_HARD_EASED_KNOBS: Knobs = [10, 9, 800, 900, 900, 6, 50, 30];
export const ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM = 500;

/** Normal calls the Apocalypse only in the last 3 s (150 ticks) of the window; Hard from the window start; Easy never (flag APOCALYPSE_ENABLED, default off). */
export const ARCADE_AI_APOCALYPSE_NORMAL_TICKS = 150;
export function aiWantsApocalypse(level: ArcadeAiLevel, left: number | undefined): boolean {
  if (left === undefined || level <= AI_EASY) return false;
  return level >= AI_HARD || left <= ARCADE_AI_APOCALYPSE_NORMAL_TICKS;
}

/**
 * Strike a foe minion (minion-ai-strike-foe-minion-dark-1223), live since SIM_VERSION 184: a SEPARATE flag from the other AI knobs (coordinator
 * decision, owner may overrule; also needs MINIONS_ENABLED). When on, the AI faces and attacks an armed foe minion in melee reach.
 */
export const ARCADE_AI_STRIKE_MINION_ON: boolean = true;

/** The five rules of idea computer-uses-every-move-1228, live since SIM_VERSION 189 (arcade-sharper.ts, arcade-first-move.ts); the px and tick values are estimates. */
export const ARCADE_AI_CLINCH_STRIKE_ON: boolean = true;
export const ARCADE_AI_FIRST_MOVE_ON: boolean = true;
export const ARCADE_AI_STRIKE_REACH_ON: boolean = true;
export const ARCADE_AI_SHOT_REACH_ON: boolean = true;
export const ARCADE_AI_LINE_STEP_ON: boolean = true;
/** A strike or shot this close to the foe is still pressed: the foe may walk into it. */
export const ARCADE_AI_STRIKE_SLACK_PX = 40;
export const ARCADE_AI_SHOT_SLACK_PX = 60;
/** Centre distance within which a buff or ring of shots, and a slowing shot, is pressed as the first move. */
export const ARCADE_AI_FIRST_BUFF_PX = 320;
export const ARCADE_AI_FIRST_SHOT_PX = 600;
/** Easy presses a first move only this many ticks into every 256. */
export const ARCADE_AI_FIRST_EASY_TICKS = 96;
