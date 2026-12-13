import type { SimEvent, SimEventKind } from '@core/index';
import { NOISE } from './white-noise';
import { FIZZLE, PICKUP } from './gem-cues';
import { URCHIN_ARM_CUE, URCHIN_SHATTER_CUE, urchinCueOf } from './rime-urchin-cue';
import { MAW_BITE, MAW_PLANT, mawCueOf } from './ash-maw-cue';

/**
 * Pure rules of the Arcade audio layers (WP-arcade-audio-layers, FUN-DESIGN section 3): which synthesised cue each
 * Arcade sim event plays, at what pitch and gain, and the voice limit. No Web Audio here; `arcade-audio.ts` renders a
 * cue's layers with oscillators and band-passed noise. Classic never emits these events and never loads this module.
 */

type Kinds = typeof SimEventKind;
/**
 * Event kinds are numbers checked against `SimEventKind` by type (here) or by a test (`KIND_CUES`): the chunk imports
 * nothing from core at run time, since a value import would add Vite's preload list to the `import()` that loads it.
 */
export const KO: Kinds['ko'] = 55;
/** The super cut-in begins (pinned to `SimEventKind` by a test). */
export const SUPER_STARTED: Kinds['superStarted'] = 50;

export { NOISE, WAVES } from './white-noise';

/** One layer: wave, start and end frequency (Hz, exponential sweep), length (ms), gain (0..1), delay (ms, default 0). */
export type Layer = readonly [wave: number, f0: number, f1: number, ms: number, gain: number, delay?: number];

/** Every cue as layers, all short (at most 0.7 s with delays). */
export const CUES = {
  /** The hit thump (light to heavy) and the super-strength impact. */
  thump: [[0, 120, 45, 90, 1], [NOISE, 2600, 600, 40, 0.4], [1, 300, 120, 45, 0.3]],
  impact: [[0, 90, 30, 170, 1], [NOISE, 900, 200, 120, 0.5]],
  /** The combo tick, pitched up per hit. */
  combo: [[1, 660, 660, 45, 0.25]],
  guard: [[1, 200, 90, 60, 0.5], [NOISE, 500, 300, 40, 0.2]],
  parry: [[0, 1568, 1568, 260, 0.35], [0, 2349, 2349, 180, 0.15]],
  crack: [[NOISE, 3200, 700, 160, 0.6], [2, 110, 40, 140, 0.25]],
  dash: [[NOISE, 500, 2500, 150, 0.35]],
  dodge: [[0, 1200, 2400, 140, 0.2]],
  clang: [[2, 523, 510, 200, 0.15], [2, 784, 770, 170, 0.1], [NOISE, 2500, 1500, 60, 0.3]],
  /** The super cut-in: a low boom, a rising sweep and a noise crack (0.42 s). */
  super: [[0, 160, 40, 420, 0.7], [3, 110, 880, 380, 0.22], [NOISE, 2000, 200, 300, 0.35]],
  /** Snag (FUN-DESIGN 2.20): the rope whip and its snap. */
  snag: [[NOISE, 1800, 400, 110, 0.35], [1, 330, 165, 90, 0.2, 60]],
  /** Traps (WP 39): the plant thunk, the arming click and the trigger pop. */
  trapSet: [[0, 180, 90, 90, 0.4]],
  trapArm: [[1, 1320, 1320, 40, 0.15]],
  trapPop: [[NOISE, 1400, 250, 180, 0.5], [0, 110, 40, 140, 0.5]],
  /** Brine Leech (BRINE_LEECH_ENABLED, replaces the Puddle's plant and latch cues): a wet noise slither sliding down, then a low sucking click as it latches (0.28 s). */
  brineLeech: [[NOISE, 900, 260, 170, 0.22], [3, 140, 70, 150, 0.16, 20], [0, 220, 90, 60, 0.35, 190]],
  /** A fire shot or blast putting out an enemy Puddle or Gust: a short hiss, not the blast pop. */
  trapDouse: [[NOISE, 3200, 900, 140, 0.25]],
  /** Grave Tusks (GRAVE_TUSKS_ENABLED, replaces Pax's Spike plant and trigger cues): a low earth crack, then a dry bone clack (0.5 s). */
  graveTusks: [[0, 110, 40, 260, 0.9], [NOISE, 500, 120, 200, 0.35, 10], [1, 900, 420, 70, 0.3, 300], [NOISE, 3200, 1500, 60, 0.3, 310]],
  /** Rime Urchin (RIME_URCHIN_ENABLED, Morblass's Spike): an icy spine click on arming, a frosty shatter on the trigger (rime-urchin-cue.ts). */
  urchinArm: URCHIN_ARM_CUE.layers,
  urchinShatter: URCHIN_SHATTER_CUE.layers,
  /** Ash Maw (ASH_MAW_ENABLED, Sindarosa's Spike): a muffled ash crunch on the plant, a jaw snap and ember hiss on the bite (ash-maw-cue.ts). */
  mawPlant: MAW_PLANT,
  mawBite: MAW_BITE,
  /** Elemental ability (FUN-DESIGN 2.24): a short rising chime as the hero calls on its element. */
  elemental: [[1, 440, 880, 160, 0.22], [0, 1320, 1760, 140, 0.12, 80]],
  /** Elemental ability by element (fire 1, water 2, earth 3, air 4): a roaring ember rush, a falling drop, a low stone knock, a bright gust. `elemental` is the fallback. */
  elemFire: [[NOISE, 500, 2200, 220, 0.3], [3, 220, 440, 200, 0.12, 40]],
  elemWater: [[0, 1100, 520, 180, 0.22], [0, 880, 440, 200, 0.16, 90]],
  elemEarth: [[0, 110, 55, 220, 0.5], [2, 82, 55, 160, 0.14, 30]],
  elemAir: [[NOISE, 1200, 3400, 200, 0.28], [1, 880, 1320, 140, 0.12, 60]],
  /** Stage hazard (systems/arcade/hazard.ts): a low rising rumble on its warning, a dull crash when it strikes. */
  hazardWarn: [[3, 55, 82, 380, 0.14], [NOISE, 200, 500, 360, 0.12]],
  hazardStrike: [[NOISE, 900, 150, 260, 0.4], [0, 70, 35, 220, 0.45]],
  /** Crowd control (events 79-81): a dizzy wobble, an icy glint, a low thud, a muffled gulp, a shatter and a short tink for a resisted one. */
  ccDaze: [[1, 880, 440, 260, 0.2], [1, 660, 330, 260, 0.15, 90]],
  ccIce: [[NOISE, 4000, 1500, 120, 0.3], [0, 1760, 1320, 200, 0.15, 30]],
  ccDown: [[0, 100, 40, 200, 0.7], [NOISE, 700, 150, 110, 0.35]],
  ccSilence: [[2, 300, 100, 180, 0.18], [NOISE, 900, 200, 150, 0.15]],
  ccShatter: [[NOISE, 5000, 1200, 160, 0.4], [2, 1568, 900, 120, 0.12]],
  ccResist: [[0, 1200, 1200, 50, 0.15], [0, 900, 900, 60, 0.12, 60]],
  /** Element gems (gem-cues.ts): a pickup chime and a fizzle per stage element. */
  gemPickFire: PICKUP.fire.layers,
  gemPickWater: PICKUP.water.layers,
  gemPickEarth: PICKUP.earth.layers,
  gemPickAir: PICKUP.air.layers,
  gemFizzFire: FIZZLE.fire.layers,
  gemFizzWater: FIZZLE.water.layers,
  gemFizzEarth: FIZZLE.earth.layers,
  gemFizzAir: FIZZLE.air.layers,
  /** Heal (view-detected hp gain, see fx/heal-fx.ts): a soft rising two-note chime, quieter than `ready`. */
  heal: [[0, 784, 784, 140, 0.14], [0, 1175, 1175, 200, 0.1, 80]],
  /** Resonance Chime moving into stage 2 (the ripple before ring 2): a short soft rising shimmer, two detuned sines, the second a little lower. */
  chimeRipple: [[0, 520, 780, 220, 0.1], [0, 494, 740, 260, 0.07, 70]],
  /** Low-life heartbeat: a soft double thud (lub-dub) while the player's hero is in the red. */
  heartbeat: [[0, 70, 45, 110, 0.55], [0, 62, 40, 130, 0.4, 150]],
  /** Reload chime (ideas/done/archon-turn-sound-chimes): the player's elemental ability is ready again; two soft high notes. */
  ready: [[0, 1568, 1568, 120, 0.12], [0, 2093, 2093, 170, 0.09, 70]],
  /** An ability slot is ready again (ReadyChimeThrottle): one soft low-key tick, quieter than the elemental `ready`; pitched by team. */
  readyAbility: [[0, 988, 988, 90, 0.07], [0, 1319, 1319, 120, 0.05, 55]],
  /** A refused action (a swap while stunned or cooling down): two short low buzzes, never a stinger. */
  denied: [[2, 150, 120, 70, 0.3], [2, 150, 120, 70, 0.3, 100]],
  sun: [[1, 523, 523, 140, 0.2], [1, 659, 659, 140, 0.2, 90], [1, 784, 784, 220, 0.2, 180]],
  rain: [[0, 1397, 1046, 90, 0.2], [0, 1175, 880, 90, 0.2, 110], [0, 988, 698, 140, 0.2, 220]],
  sand: [[NOISE, 300, 1200, 420, 0.3], [1, 147, 147, 300, 0.15]],
  gale: [[NOISE, 800, 3000, 300, 0.3], [NOISE, 3000, 900, 300, 0.25, 250]],
  eclipse: [[3, 98, 92, 500, 0.15], [3, 147, 139, 500, 0.12]],
  round: [[1, 262, 262, 200, 0.3], [1, 392, 392, 260, 0.3, 160]],
  /** The sudden-death round's start: a low, falling two-note warning (plays instead of `round`). */
  sudden: [[3, 196, 185, 220, 0.25], [3, 147, 110, 360, 0.25, 160], [NOISE, 400, 120, 300, 0.2, 160]],
  fight: [[2, 440, 880, 140, 0.18], [NOISE, 1500, 600, 120, 0.35]],
  ko: [[0, 80, 28, 500, 1], [NOISE, 1800, 120, 380, 0.5]],
  roundEnd: [[1, 392, 392, 320, 0.2], [1, 494, 494, 320, 0.16], [1, 587, 587, 320, 0.16]],
  /** The round result: a rising major triad with a bright top for a win, a falling minor one with a low rumble for a loss (a draw plays `roundEnd`). */
  youWin: [[1, 392, 392, 140, 0.22], [1, 494, 494, 140, 0.22, 110], [1, 587, 587, 140, 0.22, 220], [1, 784, 784, 300, 0.22, 330]],
  youLose: [[3, 294, 277, 200, 0.16], [3, 233, 220, 220, 0.16, 150], [3, 175, 131, 360, 0.18, 300], [0, 70, 40, 300, 0.3, 300]],
  /** Rising arpeggio; a loss or draw plays it lower (the sound map's victory or death sample plays too). */
  match: [[1, 523, 523, 120, 0.22], [1, 659, 659, 120, 0.22, 110], [1, 784, 784, 120, 0.22, 220], [1, 1046, 1046, 360, 0.22, 330]],
} as const satisfies Record<string, readonly Layer[]>;
export type CueName = keyof typeof CUES;

/** Round and match stingers always play; any other cue is dropped when the voice pool is full. */
export const STINGERS: ReadonlySet<CueName> = new Set<CueName>(['round', 'sudden', 'fight', 'ko', 'roundEnd', 'youWin', 'youLose', 'match']);

/**
 * The cue of each `SimEventKind` (numbers, see `KO`; a test checks every key against the names): hitConfirmed (41) plays
 * the thump or impact and the combo tick, weatherChanged (59) its weather's stinger and matchEnded (30) the match one.
 */
export const KIND_CUES: Readonly<Partial<Record<number, CueName>>> = {
  43: 'guard', 44: 'parry', 45: 'crack', 46: 'dash', 47: 'dodge', 48: 'clang', 50: 'super', 53: 'round', 54: 'fight',
  55: 'ko', 57: 'roundEnd', 67: 'dash', 70: 'trapSet', 71: 'trapArm', 72: 'trapPop',
  73: 'elemental', 88: 'eclipse', 76: 'hazardWarn', 77: 'hazardStrike', 79: 'ccDaze', 81: 'ccResist',
};
export const ROUND_STARTED: Kinds['roundStarted'] = 53;
const DASHED: Kinds['dashed'] = 46;
const HIT: Kinds['hitConfirmed'] = 41;
const WEATHER: Kinds['weatherChanged'] = 59;
const MATCH_END: Kinds['matchEnded'] = 30;
const ROUND_ENDED: Kinds['roundEnded'] = 57;
export const ELEMENTAL_CAST: Kinds['elementalCast'] = 73;
/** Elemental cue by `elementalCast.element` (1 fire .. 4 air). */
export const ELEMENTAL_CUES: readonly CueName[] = ['elemFire', 'elemWater', 'elemEarth', 'elemAir'];
const GEM_TAKEN: Kinds['gemTaken'] = 87;
/** Gem cue by `gemTaken.element` (stage kind 1 fire .. 4 air): a pickup, or a fizzle when `power` is -1. */
export const GEM_PICK_CUES: readonly CueName[] = ['gemPickFire', 'gemPickWater', 'gemPickEarth', 'gemPickAir'];
export const GEM_FIZZLE_CUES: readonly CueName[] = ['gemFizzFire', 'gemFizzWater', 'gemFizzEarth', 'gemFizzAir'];
const CC_STARTED: Kinds['ccStarted'] = 79;
const CC_ENDED: Kinds['ccEnded'] = 80;
/** Cue by `ccStarted.cc` (`CcKind` 1 daze .. 4 silenced); `ccEnded.reason` `CcEnd.shattered` (2) is the one end that sounds. */
export const CC_CUES: readonly CueName[] = ['ccDaze', 'ccIce', 'ccDown', 'ccSilence'];
const CC_SHATTERED = 2;
const OT_PULSE: Kinds['otPulse'] = 82;
/** Gain of the heal chime for a heal from another hero (bench heal, tag-partner mending): softer than the view-detected one. */
export const CROSS_HEAL_GAIN = 0.6;
const SNAG: Kinds['snag'] = 69;
/** `SnagEvent.expired` (data/arcade.ts): a root running out is silent; rooted, guarded and freed whip the rope. */
const SNAG_EXPIRED = 3;
const TRAP_TRIGGERED: Kinds['trapTriggered'] = 72;
const TRAP_PLACED: Kinds['trapPlaced'] = 70;
/** `TrapReason` (systems/arcade/trap.ts) and `TrapKind.puddle`, as numbers (no core import at run time). */
const TRAP_TIMEOUT = 1;
const TRAP_DOUSED = 2;
const TRAP_OVERLAP = 0;
const TRAP_PUDDLE = 2;
const TRAP_SPIKE = 3;
/** Pax's hero id, a literal so the chunk imports no core value (pinned to `TUSK_OWNER` by a test). */
export const TUSK_OWNER = 'pax';

/** Weather stinger per `Weather` kind (1 Sun .. 5 Eclipse). */
export const WEATHER_CUES: readonly CueName[] = ['sun', 'rain', 'sand', 'gale', 'eclipse'];

/** Arcade events (kind 40 and up) that are silent on purpose, with the reason; every other one has a cue (a test checks). */
export const SILENT: Readonly<Partial<Record<keyof Kinds, string>>> = {
  hitStop: 'the hit that caused it plays the thump',
  comboEnded: 'the combo ticks already counted it up',
  meterLevel: 'the meter shows it; the super start plays the super cue',
  superEnded: 'the super start and its hits carry it',
  timeOver: 'the round-end stinger plays on the same tick',
  recovered: 'no feedback in the design',
  tagIn: 'the swap sample plays (WP 20 adds the entrance)',
  weatherEnded: 'the badge and the live line say it',
  terrainChanged: 'terrain feedback is the view work package (WP 32)',
  terrainSwap: 'terrain feedback is the view work package (WP 32)',
  patchEntered: 'terrain feedback is the view work package (WP 32)',
  patchLeft: 'terrain feedback is the view work package (WP 32)',
  patchHeal: 'terrain feedback is the view work package (WP 32)',
  projectileBlocked: 'terrain feedback is the view work package (WP 32)',
  blastBlocked: 'the view cue (spark and line, fx/terrain-fx) carries it; the bomb blast itself is audible',
  elementalEnded: 'the HUD slot says it (the name, then its cooldown)',
  runStarted: 'the HUD slot and the hero moving say it',
  runEnded: 'the HUD slot says it',
  chargeEnded: 'the arrival hit plays the thump; the charge start plays the dash whoosh',
  cleanse: 'the view plays playSfx(cleanse, element) from the event (fx/cleanse-view, Arena)',
  hazardHit: 'the strike crash plays on the same tick',
  ccEnded: 'a CC running out is silent; only an ice shatter (reason 2) cracks, see pickCues',
  otPulse: 'a DoT pulse and self-mending are silent; only a heal from another hero chimes (bench heal, partner mending), see pickCues',
  otEnded: 'over-time feedback is a later work package (HUD, FX, audio)',
};

/** Hit thump gain by strength (light, medium, heavy, super); a light hit was 0.35 and read as a tap (QA r34). */
export const THUMP_GAIN = [0.5, 0.65, 0.8, 1] as const;

/**
 * Pitch factors of the hit thump (within 5% either way), indexed by the event's tick and seq: a fixed cycle rather than a
 * random draw, so a replayed match sounds the same and nothing is kept or allocated.
 */
export const PITCH_VARY = [1, 1.04, 0.97, 1.02, 0.95, 1.05, 0.98, 1.03, 0.96, 1.01] as const;

/** The combo tick climbs a semitone per hit from the second hit, up to an octave. */
export const comboPitch = (hits: number): number => 2 ** (Math.min(Math.max(hits - 2, 0), 12) / 12);

/** Pitch of the match stinger after a loss or draw. */
const LOSS_PITCH = 0.75;

/** The player's team (index 0, as `winner === 0` above); only its elemental reload chimes. */
export const READY_TEAM = 0;
/** Ability ready chime pitch by team: the player's side bright, the opponent's a fourth lower (Archon II: pitch by side). */
export const READY_PITCH: readonly number[] = [1, 0.75];
/** Cooldown of each elemental by `elementalCast.element` (1 fire .. 4 air) in sim ticks: `ELEMENTAL_COOLDOWN_TICKS` (a test pins this to the data). */
export const ELEMENTAL_READY_TICKS: readonly number[] = [0, 1750, 1250, 1750, 1750];

/**
 * When the player's elemental recharges, in sim ticks (the audio clock runs on through pause and hidden tabs): armed by the cast event, due once the tick reaches it, and
 * dropped on the next round (the cooldown resets with the round). View-only; no sim state.
 */
export class ReloadChime {
  private at = Infinity;

  /** Arms the chime for an elemental cast of `element` at sim tick `tick` (an unknown element arms nothing). */
  arm(element: number, tick: number): void {
    const cd = ELEMENTAL_READY_TICKS[element] ?? 0;
    this.at = cd > 0 ? tick + cd : Infinity;
  }

  /** Forgets a pending chime (a new round). */
  reset(): void {
    this.at = Infinity;
  }

  /** True once, when sim tick `tick` has reached the armed tick. */
  due(tick: number): boolean {
    if (tick < this.at) return false;
    this.at = Infinity;
    return true;
  }
}

/** `TrapKind.gust` as a number (no core import at run time). */
const TRAP_GUST = 4;

/** The part of an observation `TrapView` the ripple watch reads. */
export interface RippleTrap {
  readonly kind: number;
  readonly ringIn?: number;
}

/** The part of the render view's `RenderArcade` that `chimeRipples` reads (`traps` stride 6, kind first; `trapRing` per slot). */
export interface ChimeRingView {
  readonly traps: readonly number[];
  readonly trapRing: readonly number[];
}

const RIPPLE_SCRATCH: { kind: number; ringIn?: number }[] = [];

/** Maps the render view's trap table to ripple-watch input: `ringIn` is set only where `trapRing` >= 0. The array is reused. */
export function chimeRipples(v: ChimeRingView | undefined): readonly RippleTrap[] | undefined {
  if (!v) return undefined;
  const n = v.trapRing.length;
  RIPPLE_SCRATCH.length = n;
  for (let i = 0; i < n; i++) {
    const e = (RIPPLE_SCRATCH[i] ??= { kind: 0 });
    e.kind = v.traps[i * 6] ?? 0;
    const r = v.trapRing[i] ?? -1;
    if (r >= 0) e.ringIn = r; else delete e.ringIn;
  }
  return RIPPLE_SCRATCH;
}

/**
 * Resonance Chime ripple cue, view side: compared frame to frame by trap slot, a Gust whose `ringIn` appears (stage 1 to
 * stage 2) is one ripple. No sim event; a view without a chime (the flag is off) never has `ringIn`, so it stays silent.
 */
export class ChimeRippleWatch {
  private staged: boolean[] = [];

  /** True once for each frame in which a trap entered stage 2 (`undefined`: no view, forgets every slot). */
  step(traps: readonly RippleTrap[] | undefined): boolean {
    const next: boolean[] = [];
    let rippled = false;
    traps?.forEach((t, i) => {
      const now = t.kind === TRAP_GUST && t.ringIn !== undefined;
      next[i] = now;
      if (now && !this.staged[i]) rippled = true;
    });
    this.staged = next;
    return rippled;
  }
}

/** Most voices (one per layer) sounding at once, and the shortest gap between two plays of the same cue. */
export const MAX_VOICES = 10;
export const MIN_GAP_MS = 30;

/** The music is cut for this long on a KO, then stays ducked until `KO_DUCK_MS` (the manager's `DUCK_MS`). */
export const KO_CUT_MS = 300;
export const KO_DUCK_MS = 600;

/** The super cut-in freezes the sim for 40 ticks (800 ms at 50 Hz); the music stays ducked that long, then returns. */
export const SUPER_DUCK_MS = 800;
/** Each low-life heartbeat dips the music for this long (the lub-dub is about 280 ms), so it returns between beats (the gap is at least `BEAT_FAST_MS`). */
export const BEAT_DUCK_MS = 350;

/** Low life: the active hero's HP fraction at or under this beats the heart; the gap shrinks from `BEAT_SLOW_MS` to `BEAT_FAST_MS` as it nears 0. */
export const LOW_LIFE = 0.25;
export const BEAT_SLOW_MS = 1100;
export const BEAT_FAST_MS = 600;

/** Ms between heartbeats at HP fraction `life`, or 0 for no beat (above `LOW_LIFE`, or none left: a downed hero is silent). */
export function heartbeatGap(life: number): number {
  if (!(life > 0) || life > LOW_LIFE) return 0;
  return Math.round(BEAT_FAST_MS + ((BEAT_SLOW_MS - BEAT_FAST_MS) * life) / LOW_LIFE);
}

/** A super jump (`dashed` while `RenderArcade.superJump`) plays the dash whoosh lower (0.6x) and louder, so it reads as the bigger leap. */
export const SUPER_JUMP_PITCH = 0.6;
export const SUPER_JUMP_GAIN = 1.3;
/** Whether fighter `id`'s dash is a super jump (the view's `RenderArcade.superJump`). */
export type IsSuperJump = (id: number) => boolean;

/** A roll (`dashed` while `RenderArcade.roll`, only with ROLL_ENABLED) plays the dash whoosh a little lower and louder than a plain dash, but above the super jump's leap. */
export const ROLL_PITCH = 0.85;
export const ROLL_GAIN = 1.15;
/** Whether fighter `id`'s dash is a roll (the view's `RenderArcade.roll`, gated by ROLL_ENABLED where it is wired). */
export type IsRolling = (id: number) => boolean;

/** A shot bent by an air patch (`projectileDiverted`, Arcade air stages) plays the dash whoosh higher and quieter: a gust, not a leap. */
export const DIVERT_PITCH = 1.3;
export const DIVERT_GAIN = 0.5;
const PROJECTILE_DIVERTED: Kinds['projectileDiverted'] = 89;

export type PlayCue = (name: CueName, pitch: number, gain: number) => void;

/** Calls `play` for each cue of event `e` (none for a silent or Classic event); `sudden` says a round starting is the sudden-death one. */
export function pickCues(e: SimEvent, play: PlayCue, sudden: () => boolean = () => false, jumping: IsSuperJump = () => false, rolling: IsRolling = () => false, leech: boolean = false, heroOf: (id: number) => string | undefined = () => undefined, tusks: boolean = false, urchin: boolean = false, maw: boolean = false): void {
  const urchinCue = urchin ? urchinCueOf(e, heroOf, true) : undefined;
  const mawCue = maw ? mawCueOf(e, heroOf, true) : undefined;
  if (tusks && e['trap'] === TRAP_SPIKE && (e.kind === TRAP_PLACED || (e.kind === TRAP_TRIGGERED && e['reason'] === TRAP_OVERLAP)) && heroOf(e.sourceId) === TUSK_OWNER) {
    // Grave Tusks (flag on, Pax's Spike): the plant thunk and the trigger pop become the earth crack and bone clack
    play('graveTusks', 1, 1);
  } else if (urchinCue) {
    // Rime Urchin (flag on, Morblass's Spike): the arming click and the trigger pop become the spine click and the frost shatter
    play(urchinCue === URCHIN_ARM_CUE ? 'urchinArm' : 'urchinShatter', 1, 1);
  } else if (mawCue) {
    // Ash Maw (flag on, Sindarosa's Spike): the plant thunk and the trigger pop become the ash crunch and the jaw snap
    play(mawCue === MAW_PLANT ? 'mawPlant' : 'mawBite', 1, 1);
  } else if (leech && e['trap'] === TRAP_PUDDLE && (e.kind === TRAP_PLACED || (e.kind === TRAP_TRIGGERED && e['reason'] === TRAP_OVERLAP))) {
    // Brine Leech (flag on): the Puddle's plant thunk and latch pop become the leech's slither and latch
    play('brineLeech', 1, 1);
  } else if (e.kind === ROUND_STARTED && sudden()) {
    play('sudden', 1, 1);
  } else if (e.kind === DASHED && jumping(e.sourceId)) {
    play('dash', SUPER_JUMP_PITCH, SUPER_JUMP_GAIN);
  } else if (e.kind === DASHED && rolling(e.sourceId)) {
    play('dash', ROLL_PITCH, ROLL_GAIN);
  } else if (e.kind === PROJECTILE_DIVERTED) {
    play('dash', DIVERT_PITCH, DIVERT_GAIN);
  } else if (e.kind === HIT) {
    const s = Math.min(3, Math.max(0, e['strength'] ?? 0));
    play(s === 3 ? 'impact' : 'thump', PITCH_VARY[(e.tick + e.seq) % PITCH_VARY.length] ?? 1, THUMP_GAIN[s] ?? 1);
    const hits = e['combo'] ?? 0;
    if (hits >= 2) play('combo', comboPitch(hits), 1);
  } else if (e.kind === WEATHER) {
    const cue = WEATHER_CUES[(e['weather'] ?? 0) - 1];
    if (cue) play(cue, 1, 1);
  } else if (e.kind === MATCH_END) {
    play('match', e['winner'] === 0 ? 1 : LOSS_PITCH, 1);
  } else if (e.kind === ROUND_ENDED) {
    // the result motif of the winner; a draw keeps the neutral round-end chord
    play(e['winner'] === 0 ? 'youWin' : e['winner'] === 1 ? 'youLose' : 'roundEnd', 1, 1);
  } else if (e.kind === ELEMENTAL_CAST) {
    play(ELEMENTAL_CUES[(e['element'] ?? 0) - 1] ?? KIND_CUES[ELEMENTAL_CAST] ?? 'elemental', 1, 1);
  } else if (e.kind === GEM_TAKEN) {
    const cue = ((e['power'] ?? -1) === -1 ? GEM_FIZZLE_CUES : GEM_PICK_CUES)[(e['element'] ?? 0) - 1];
    if (cue) play(cue, 1, 1);
  } else if (e.kind === CC_STARTED) {
    play(CC_CUES[(e['cc'] ?? 0) - 1] ?? 'ccDaze', 1, 1);
  } else if (e.kind === CC_ENDED) {
    if (e['reason'] === CC_SHATTERED) play('ccShatter', 1, 1);
  } else if (e.kind === OT_PULSE) {
    // heal-fx drops benched fighters, so a heal from another hero would be silent; every cross-heal pulse (the instant part and each mending tick) chimes softly
    if (e['heal'] === 1 && e['source'] !== e['id']) play('heal', 1, CROSS_HEAL_GAIN);
  } else if (e.kind === SNAG) {
    if (e['reason'] !== SNAG_EXPIRED) play('snag', 1, 1);
  } else if (e.kind === TRAP_TRIGGERED && e['reason'] === TRAP_DOUSED) {
    play('trapDouse', 1, 1);
  } else if (e.kind === TRAP_TRIGGERED && e['reason'] === TRAP_TIMEOUT && e['trap'] === TRAP_PUDDLE) {
    // a Puddle drying up is not a blast: silent (its ring fades in the view)
  } else {
    const cue = KIND_CUES[e.kind];
    if (cue) play(cue, 1, 1);
  }
}

/**
 * The voice pool: a cue needs one voice per layer. Times are ms on the audio clock; a voice is the function that
 * disconnects it. A cue other than a stinger is dropped when its voices would take the pool over `MAX_VOICES`, or when
 * the same cue played under `MIN_GAP_MS` ago (a multi-hit volley gives one thump per gap); a stinger (at most four
 * voices, a few per round) always plays.
 */
export class Voices {
  private readonly ends: number[] = [];
  private readonly kills: (() => void)[] = [];
  private readonly last = new Map<CueName, number>();

  /** Voices still sounding at `now` (the ended ones are released). */
  active(now: number): number {
    for (let i = this.ends.length - 1; i >= 0; i--) {
      if ((this.ends[i] ?? 0) <= now) {
        this.ends.splice(i, 1);
        this.kills.splice(i, 1)[0]?.();
      }
    }
    return this.ends.length;
  }

  /** Whether cue `name` of `layers` voices may start at `now`. */
  admit(name: CueName, layers: number, now: number): boolean {
    if (STINGERS.has(name)) return true;
    if (now - (this.last.get(name) ?? -Infinity) < MIN_GAP_MS || this.active(now) + layers > MAX_VOICES) return false;
    this.last.set(name, now);
    return true;
  }

  /** Holds a started voice until `end`. */
  add(kill: () => void, end: number): void {
    this.ends.push(end);
    this.kills.push(kill);
  }

  /** Disconnects every voice (teardown). */
  clear(): void {
    this.ends.length = 0;
    for (const kill of this.kills.splice(0)) kill();
  }
}
