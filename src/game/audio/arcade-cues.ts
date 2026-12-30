import type { SimEvent, SimEventKind } from '@core/index';
import type { CueName } from './arcade-cue-table';
import { URCHIN_ARM_CUE, urchinCueOf } from './rime-urchin-cue';
import { MAW_PLANT, mawCueOf } from './ash-maw-cue';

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
export { CUES, type CueName, type Layer } from './arcade-cue-table';

/** Round and match stingers always play; any other cue but the Super start is dropped when the voice pool is full. */
export const STINGERS: ReadonlySet<CueName> = new Set<CueName>(['round', 'sudden', 'fight', 'ko', 'roundEnd', 'youWin', 'youLose', 'match']);

/**
 * The cue of each `SimEventKind` (numbers, see `KO`; a test checks every key against the names): hitConfirmed (41) plays
 * the thump or impact and the combo tick, weatherChanged (59) its weather's stinger and matchEnded (30) the match one.
 */
export const KIND_CUES: Readonly<Partial<Record<number, CueName>>> = {
  43: 'guard', 44: 'parry', 45: 'crack', 46: 'dash', 47: 'dodge', 48: 'clang', 50: 'super', 53: 'round', 54: 'fight',
  55: 'ko', 57: 'roundEnd', 67: 'dash', 84: 'dash', 90: 'dash', 70: 'trapSet', 71: 'trapArm', 72: 'trapPop',
  73: 'elemental', 88: 'eclipse', 76: 'hazardWarn', 77: 'hazardStrike', 79: 'ccDaze', 81: 'ccResist', 93: 'chimeRipple',
};
export const ROUND_STARTED: Kinds['roundStarted'] = 53;
export const TIME_OVER: Kinds['timeOver'] = 56;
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
const GEM_PICK_CUES: readonly CueName[] = ['gemPickFire', 'gemPickWater', 'gemPickEarth', 'gemPickAir'];
const GEM_FIZZLE_CUES: readonly CueName[] = ['gemFizzFire', 'gemFizzWater', 'gemFizzEarth', 'gemFizzAir'];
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
const TRAP_BROKEN = 3;
const TRAP_BOMB = 1;
const TRAP_PUDDLE = 2;
const TRAP_SPIKE = 3;
const TRAP_SWARM = 6;
/** Heroes whose trap only crumbles or thins out when its time is up (Stone Husk, Gnarlroot, Dust Devil), and Lava Crack's: literals, as `TUSK_OWNER`. */
const FADING_OWNERS: ReadonlySet<string> = new Set(['rokcore', 'treenoc', 'cyclonius']);
const POOL_OWNER = 'lavax';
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
  runEnded: 'the HUD slot says it',
  chargeEnded: 'the arrival hit plays the thump; the charge start plays the dash whoosh',
  cleanse: 'the view plays playSfx(cleanse, element) from the event (fx/cleanse-view, Arena)',
  hazardHit: 'the strike crash plays on the same tick',
  ccEnded: 'a CC running out is silent; only an ice shatter (reason 2) cracks, see pickCues',
  otPulse: 'a DoT pulse and self-mending are silent; only a heal from another hero chimes (bench heal, partner mending), see pickCues',
  otEnded: 'over-time feedback is a later work package (HUD, FX, audio)',
  assistCast: 'the view plays the partner ability cast sound from the event (arena-feeds playCasts)',
  assistEnded: 'live in team fights (flag yAssist); assistStep emits it for left, koSwap and roundReset, and assist-hit for hit (an enemy struck the assistant; a `damage` cue already plays); assist audio is a later slice',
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
/**
 * Cooldown of each elemental by `elementalCast.element` (1 fire .. 4 air) in sim ticks: `ELEMENTAL_COOLDOWN_TICKS` (a test pins
 * this to the data). Used only by a layer mounted without a view's game clock.
 */
export const ELEMENTAL_READY_TICKS: readonly number[] = [0, 1750, 1250, 1750, 1750];

/**
 * When the player's elemental recharges: armed by the cast event, due once the clock reaches it (the audio clock runs on through
 * pause and hidden tabs), and dropped on the next round (the cooldown resets with the round). With a view the armed tick is the
 * sim's own ready tick and `due` takes the game clock, which hit-stop, super freezes and KO slow motion hold. View-only.
 */
export class ReloadChime {
  private at = Infinity;
  private caster = 0;

  /** Arms the chime for tick `readyAt` (0: no lock, nothing to chime) of the entity `caster`. */
  armAt(readyAt: number, caster = 0): void {
    this.at = readyAt > 0 ? readyAt : Infinity;
    this.caster = caster;
  }

  /** Arms from the magic-off cooldown of `element`, cast at tick `tick` (an unknown element arms nothing). */
  arm(element: number, tick: number): void {
    const cd = ELEMENTAL_READY_TICKS[element] ?? 0;
    this.armAt(cd > 0 ? tick + cd : 0);
  }

  /** Forgets a pending chime (a new round). */
  reset(): void {
    this.at = Infinity;
  }

  /**
   * True once, when `tick` (on the clock the chime was armed on) has reached the armed tick. `readyAtOf` is the sim's ready
   * tick by entity now: one that no longer matches means an online rollback removed the cast, so nothing sounds.
   */
  due(tick: number, readyAtOf?: (caster: number) => number): boolean {
    if (tick < this.at) return false;
    const at = this.at;
    this.at = Infinity;
    return !readyAtOf || readyAtOf(this.caster) === at;
  }
}

/** `TrapKind.gust` as a number (no core import at run time). */
const TRAP_GUST = 4;

/** How far a rollback can move an event (`ROLLBACK_WINDOW`, pinned by a test). */
export const MOVED_TICKS = 8;
const FIGHT: Kinds['fight'] = 54;
/** The kinds that happen once a round, so two within `MOVED_TICKS` are one event that a rollback moved. */
const ONCE: ReadonlySet<number> = new Set<number>([MATCH_END, ROUND_STARTED, FIGHT, KO, ROUND_ENDED]);

const PHASE_TURN: Kinds['luminancePhase'] = 93;
/** Game ticks of one day phase (`LUMINANCE_PHASE_TICKS`, pinned by a test): an earlier phase event opens the match, it turns nothing. */
export const OPENING_PHASE_TICKS = 750;

/**
 * Online, a corrected remote input can move a KO or a round's end by a few ticks, which gives it a new event id that the
 * Arena's play-once filter lets through. The stingers must not sound twice for it. Offline nothing ever moves.
 * The day phase cue goes by the phase instead: a corrected hit-stop can move its event further than `MOVED_TICKS`.
 */
export class MovedStingers {
  private readonly at = new Map<number, { readonly tick: number; readonly winner: number | undefined }>();
  private phase: number | undefined;

  /**
   * True when event `e` must not sound: a once-a-round one already heard a few ticks away, the phase the match opens in
   * (the round stinger has that moment) or a day phase already heard.
   */
  repeat(e: SimEvent): boolean {
    if (e.kind === PHASE_TURN) {
      const heard = e.tick < OPENING_PHASE_TICKS || e['phase'] === this.phase;
      this.phase = e['phase'];
      return heard;
    }
    if (!ONCE.has(e.kind)) return false;
    const last = this.at.get(e.kind);
    // A result corrected to the other side is news, not the same stinger again.
    const winner = e.kind === ROUND_ENDED || e.kind === MATCH_END ? e['winner'] : undefined;
    this.at.set(e.kind, { tick: e.tick, winner });
    return last !== undefined && last.winner === winner && Math.abs(e.tick - last.tick) <= MOVED_TICKS;
  }
}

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

type PlayCue = (name: CueName, pitch: number, gain: number) => void;

/** True when `e` ends a trap that hurts nobody as it goes. `pools` holds the slots where a Lava Crack burst and left its pool. */
function fadesAway(e: SimEvent, heroOf: (id: number) => string | undefined, pools: Set<number>): boolean {
  if (e.kind === ROUND_STARTED) pools.clear();
  if (e.kind === TRAP_PLACED) pools.delete(e['slot'] ?? 0);
  if (e.kind !== TRAP_TRIGGERED) return false;
  const slot = e['slot'] ?? 0;
  const pool = pools.delete(slot);
  const reason = e['reason'];
  if (reason === TRAP_DOUSED || reason === TRAP_BROKEN) return false;
  if (e['trap'] === TRAP_BOMB && heroOf(e.sourceId) === POOL_OWNER) {
    if (!pool) pools.add(slot);
    return pool;
  }
  if (reason !== TRAP_TIMEOUT) return false;
  return e['trap'] === TRAP_PUDDLE || e['trap'] === TRAP_SWARM || FADING_OWNERS.has(heroOf(e.sourceId) ?? '');
}

/** Calls `play` for each cue of event `e` (none for a silent or Classic event); `sudden` says a round starting is the sudden-death one. */
export function pickCues(e: SimEvent, play: PlayCue, sudden: () => boolean = () => false, jumping: IsSuperJump = () => false, rolling: IsRolling = () => false, leech: boolean = false, heroOf: (id: number) => string | undefined = () => undefined, tusks: boolean = false, urchin: boolean = false, maw: boolean = false, pools: Set<number> = new Set()): void {
  const faded = fadesAway(e, heroOf, pools);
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
  } else if (faded) {
    // a Puddle drying up, a husk crumbling or a lava pool cooling is not a blast: silent (it fades in the view)
  } else {
    const cue = e['heard'] === 1 ? undefined : KIND_CUES[e.kind]; // `heard`: a restated run start (PlayOnce)
    if (cue) play(cue, 1, 1);
  }
}

/**
 * The voice pool: a cue needs one voice per layer. Times are ms on the audio clock; a voice is the function that
 * disconnects it. A cue other than a stinger is dropped when its voices would take the pool over `MAX_VOICES` (the Super
 * start is never lost to a full pool), or when the same cue played under `MIN_GAP_MS` ago (a multi-hit volley gives one
 * thump per gap); a stinger (at most four voices, a few per round) always plays.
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
    if (now - (this.last.get(name) ?? -Infinity) < MIN_GAP_MS || (name !== 'super' && this.active(now) + layers > MAX_VOICES)) return false;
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
