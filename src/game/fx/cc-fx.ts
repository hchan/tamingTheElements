import { SimEventKind, RecoveredReason, SnagEvent, abilitySlugAt, type SimEvent } from '@core/index';
import { clamp01 } from '../views/pose-math';
import {
  BIT, CC_HOLDS, CC_PRIORITY, FLUNG_MIN_SPEED, FLUNG_TRAIL_MIN_STEP, HOLD_IN_TICKS, LATCH_TIMEOUT_TICKS, MIRE_GAIT, SLOW_DRAG_GAIT,
  type CcKind, type CcKindOrNone, type CcRelease,
} from './cc-fx-look';

/**
 * Crowd-control look model (idea crowd-control-animations, CA2): which control state a hero shows, its start / hold / release
 * beats and the overlay parts. Pure (no Phaser, no clock, no sim state, no trig, no Math.random, no allocation per call):
 * the pose layer (views/cc-pose.ts) and the overlay view read it. Ticks are view ticks (50 per second, fractional allowed);
 * all state is derived from the tick passed in, so calling `update` twice for one tick changes nothing. Reduced motion keeps
 * every cue but drops the motion: holds become a static tilt plus a static glyph, beats become fades of 150 ms or less.
 */

/** What the sim read-outs say about one hero this frame (one reusable object per caller). */
export interface CcRead {
  stunLeft: number;
  rootLeft: number;
  rootImmuneLeft: number;
  mireLeft: number;
  kbSpeed: number;
  /** Px this hero moved on the last sim tick (the knock-back read-out has a speed only, so this gives its direction). */
  dx: number;
  dy: number;
  /** Classic: status 5 live, or the Vines victim (`frozen` with no live melee box on the team). */
  locked: boolean;
  lockedLeft: number;
  /** Status 6 or 9. */
  slowed: boolean;
  slowLeft: number;
  /** Statuses 11, 12, 13, 10 (iced, downed, silenced, dazed): ticks left, 0 when absent. */
  icedLeft: number;
  downedLeft: number;
  silencedLeft: number;
  dazedLeft: number;
  /** +1 when the attacker is to the left of this hero (it is thrown right), else -1. */
  awaySide: number;
}
export function makeRead(): CcRead {
  return { stunLeft: 0, rootLeft: 0, rootImmuneLeft: 0, mireLeft: 0, kbSpeed: 0, dx: 0, dy: 0, locked: false, lockedLeft: 0, slowed: false, slowLeft: 0, icedLeft: 0, downedLeft: 0, silencedLeft: 0, dazedLeft: 0, awaySide: 1 };
}

/** The resolved look of one hero (the tracker owns one per slot and reuses it). */
export interface CcState {
  kind: CcKindOrNone;
  /** Ticks since the kind began. */
  age: number;
  /** Ticks of the kind's own timer left (0 when it has none). */
  left: number;
  /** Timer length when the kind began. */
  total: number;
  /** 0..1 body hold, eased in over HOLD_IN_TICKS. */
  hold: number;
  /** Gait multiplier of locomotion (drag and mired scale it even under another kind). */
  gait: number;
  /** +1 thrown (or facing) right, -1 left; a flung hero takes it from its real movement. */
  side: number;
  /** The `side` the released hold had, so its release beat leans the same way (the foe may have moved since). */
  releaseSide: number;
  /** A flung hero moving mostly upright: -1 up, +1 down, else 0. */
  lift: number;
  /** Tick the current kind began. */
  startTick: number;
  release: CcRelease;
  /** Tick the release began, and ticks since. */
  releaseTick: number;
  releaseAge: number;
  /** True on the tick a release began (use it to trigger one FlashGate-gated ring). */
  releaseFresh: boolean;
  /** True when the release was a cap break-out (juggle or combo cap): the view may add a ring. */
  breakout: boolean;
  /** Counts releases since the slot was reset: a release fires once per end. */
  releaseSeq: number;
  rootImmune: boolean;
}
function makeState(): CcState {
  return {
    kind: 'none', age: 0, left: 0, total: 0, hold: 0, gait: 1, side: 1, releaseSide: 1, lift: 0, startTick: 0, release: 'none', releaseTick: -1e9, releaseAge: 1e9,
    releaseFresh: false, breakout: false, releaseSeq: 0, rootImmune: false,
  };
}

const STUN_KINDS = BIT.reel | BIT.stagger | BIT.recoil | BIT.gust | BIT.iced | BIT.downed | BIT.dazed;
const L_STAGGER = 0;
const L_GUST = 1;
const L_RECOIL = 2;
const LATCHES = 3;
const LATCH_KIND: readonly CcKind[] = ['stagger', 'gust', 'recoil'];

/**
 * Per-slot (hero entity id) tracker. Feed it the step's events with `feed`, then call `update(slot, tick, read)` once per frame
 * per live hero. No allocation after construction.
 */
export class CcTracker {
  private readonly states: CcState[] = [];
  private readonly latch: Int32Array;
  private readonly latchTick: Int32Array;
  private readonly prevMask: Int32Array;
  private readonly recovered: Int8Array;
  private readonly snagEnd: Int8Array;
  private readonly cleansed: Uint8Array;

  constructor(readonly slots = 8) {
    for (let i = 0; i < slots; i++) this.states.push(makeState());
    this.latch = new Int32Array(slots * LATCHES);
    this.latchTick = new Int32Array(slots * LATCHES);
    this.prevMask = new Int32Array(slots);
    this.recovered = new Int8Array(slots).fill(-1);
    this.snagEnd = new Int8Array(slots).fill(-1);
    this.cleansed = new Uint8Array(slots);
  }

  state(slot: number): CcState {
    return this.states[slot] as CcState;
  }

  reset(slot?: number): void {
    const from = slot ?? 0;
    const to = slot === undefined ? this.slots : slot + 1;
    for (let i = from; i < to; i++) {
      const s = this.states[i] as CcState;
      s.kind = 'none'; s.age = 0; s.left = 0; s.total = 0; s.hold = 0; s.gait = 1; s.lift = 0; s.release = 'none'; s.releaseTick = -1e9; s.releaseAge = 1e9;
      s.releaseFresh = false; s.breakout = false; s.releaseSeq = 0; s.rootImmune = false;
      for (let k = 0; k < LATCHES; k++) this.latch[i * LATCHES + k] = 0;
      this.prevMask[i] = 0;
      this.recovered[i] = -1;
      this.snagEnd[i] = -1;
      this.cleansed[i] = 0;
    }
  }

  private arm(slot: number, which: number, tick: number): void {
    if (slot < 0 || slot >= this.slots) return;
    const i = slot * LATCHES + which;
    if (this.latch[i] === 0) {
      this.latch[i] = 1;
      this.latchTick[i] = tick;
    }
  }

  /**
   * One sim event. Latches: a guard break (stagger), a parried MELEE attacker (recoil; a reflected shot stuns nobody, so it
   * gives nothing) and a Tornado hit (gust). Release reasons: `recovered`, `snag` (expired, freed) and `cleanse`.
   */
  feed(ev: SimEvent, tick: number): void {
    switch (ev.kind) {
      case SimEventKind.guardBroken:
        this.arm(ev.target as number, L_STAGGER, tick);
        break;
      case SimEventKind.parried:
        if (!ev.reflected) this.arm(ev.attacker as number, L_RECOIL, tick);
        break;
      case SimEventKind.hitConfirmed:
        if (abilitySlugAt(ev.ability as number) === 'tornado') this.arm(ev.target as number, L_GUST, tick);
        break;
      case SimEventKind.recovered:
        if ((ev.id as number) >= 0 && (ev.id as number) < this.slots) this.recovered[ev.id as number] = ev.reason as number;
        break;
      case SimEventKind.snag:
        if ((ev.reason === SnagEvent.expired || ev.reason === SnagEvent.freed) && (ev.id as number) < this.slots) this.snagEnd[ev.id as number] = ev.reason;
        break;
      case SimEventKind.cleanse:
        if (ev.sourceId < this.slots) this.cleansed[ev.sourceId] = 1;
        break;
      default:
        break;
    }
  }

  update(slot: number, tick: number, r: CcRead): CcState {
    const st = this.states[slot] as CcState;
    const base = slot * LATCHES;
    // Latches colour the stun they arrived with: armed -> seen with the stun -> cleared when that stun ends.
    let latched: CcKindOrNone = 'none';
    for (let k = 0; k < LATCHES; k++) {
      const i = base + k;
      if (this.latch[i] === 1) {
        if (r.stunLeft > 0) this.latch[i] = 2;
        else if (tick - (this.latchTick[i] as number) > LATCH_TIMEOUT_TICKS) this.latch[i] = 0;
      } else if (this.latch[i] === 2 && r.stunLeft <= 0) this.latch[i] = 0;
      if (this.latch[i] !== 0 && r.stunLeft > 0 && latched === 'none') latched = LATCH_KIND[k] as CcKind;
    }
    let mask = 0;
    if (r.locked) mask |= BIT.locked;
    if (r.icedLeft > 0) mask |= BIT.iced;
    if (r.downedLeft > 0) mask |= BIT.downed;
    if (r.dazedLeft > 0) mask |= BIT.dazed;
    if (r.silencedLeft > 0) mask |= BIT.silenced;
    if (r.stunLeft > 0) mask |= BIT[latched === 'none' ? 'reel' : latched];
    if (r.rootLeft > 0) mask |= BIT.snared;
    if (r.kbSpeed >= FLUNG_MIN_SPEED) mask |= BIT.flung;
    if (r.mireLeft > 0) mask |= BIT.mired;
    if (r.slowed) mask |= BIT.drag;
    let kind: CcKindOrNone = 'none';
    for (const k of CC_PRIORITY) {
      if (mask & BIT[k]) {
        kind = k;
        break;
      }
    }
    const prev = st.kind;
    if (kind !== prev) {
      // A latch arriving one frame after its stun began only re-labels the stun: no release beat.
      const relabel = r.stunLeft > 0 && STUN_KINDS & BIT[prev as CcKind] && STUN_KINDS & BIT[kind as CcKind];
      if (prev !== 'none' && !(mask & BIT[prev]) && !relabel) this.release(st, slot, prev, tick);
      st.kind = kind;
      st.startTick = tick;
      st.side = r.awaySide >= 0 ? 1 : -1;
      st.lift = 0;
      st.total = kind === 'none' ? 0 : ownLeft(kind, r);
    }
    if (kind === 'flung') followThrow(st, r.dx, r.dy);
    st.left = kind === 'none' ? 0 : ownLeft(kind, r);
    if (st.left > st.total) st.total = st.left;
    st.age = kind === 'none' ? 0 : Math.max(0, tick - st.startTick);
    st.hold = kind !== 'none' && CC_HOLDS[kind] ? clamp01(st.age / HOLD_IN_TICKS) : 0;
    st.gait = mask & BIT.mired ? MIRE_GAIT : mask & BIT.drag ? SLOW_DRAG_GAIT : 1;
    st.rootImmune = r.rootImmuneLeft > 0;
    st.releaseAge = tick - st.releaseTick;
    st.releaseFresh = st.releaseAge === 0;
    this.prevMask[slot] = mask;
    this.recovered[slot] = -1;
    this.snagEnd[slot] = -1;
    this.cleansed[slot] = 0;
    return st;
  }

  private release(st: CcState, slot: number, ended: CcKind, tick: number): void {
    const reason = this.recovered[slot] as number;
    const cap = reason === RecoveredReason.juggleCap || reason === RecoveredReason.stunCap;
    let rel: CcRelease;
    st.breakout = false;
    switch (ended) {
      case 'reel':
      case 'stagger':
      case 'dazed':
        rel = cap ? 'snap' : 'shake';
        st.breakout = cap;
        break;
      case 'recoil':
        rel = cap ? 'snap' : 'settle';
        st.breakout = cap;
        break;
      case 'gust':
        rel = cap ? 'snap' : 'unwind';
        st.breakout = cap;
        break;
      case 'locked':
      case 'iced':
        rel = 'crack';
        break;
      case 'downed':
        rel = 'rise';
        break;
      case 'silenced':
        rel = 'dissolve';
        break;
      case 'snared':
        rel = this.cleansed[slot] ? 'dissolve' : this.snagEnd[slot] === SnagEvent.freed ? 'burst' : 'slack';
        break;
      case 'mired':
        rel = 'glob';
        break;
      case 'drag':
        rel = 'lighten';
        break;
      default:
        rel = 'settle';
        break;
    }
    st.release = rel;
    st.releaseSide = st.side;
    st.releaseTick = tick;
    st.releaseSeq++;
  }
}

/** Points a flung look along the way the hero really goes (a wall bounce turns it round); upright when over twice as tall as wide. */
function followThrow(st: CcState, dx: number, dy: number): void {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ay >= FLUNG_TRAIL_MIN_STEP && ay > ax * 2) st.lift = dy < 0 ? -1 : 1;
  else if (ax >= FLUNG_TRAIL_MIN_STEP) {
    st.side = dx < 0 ? -1 : 1;
    st.lift = 0;
  }
}

function ownLeft(kind: CcKind, r: CcRead): number {
  switch (kind) {
    case 'reel': case 'stagger': case 'recoil': case 'gust': return r.stunLeft;
    case 'snared': return r.rootLeft;
    case 'mired': return r.mireLeft;
    case 'locked': return r.lockedLeft;
    case 'iced': return r.icedLeft;
    case 'downed': return r.downedLeft;
    case 'silenced': return r.silencedLeft;
    case 'dazed': return r.dazedLeft;
    case 'drag': return r.slowLeft;
    default: return 0;
  }
}

/** How much of the idle auras a CC dims (R3): 0 none, 1 dim to 0.4 and drop the front layer, 2 hide. */
const CcSuppress = { none: 0, dim: 1, hide: 2 } as const;
export function ccSuppress(kind: CcKindOrNone): number {
  if (kind === 'none') return CcSuppress.none;
  return kind === 'locked' || kind === 'iced' ? CcSuppress.hide : CcSuppress.dim;
}
/** Under mire the ground parts (puddles, dust, crack) are hidden. */
export function ccHidesGround(kind: CcKindOrNone): boolean {
  return kind === 'mired';
}


export {
  CC_HOLDS, CC_LOOKS, CC_LINE_SHAPES, CC_FRAMES, CC_PRIORITY, CC_SHAPES, FLUNG_MIN_SPEED, HOLD_IN_TICKS, LATCH_TIMEOUT_TICKS, MIRE_GAIT,
  REDUCED_RELEASE_MS, RELEASE_MS, SLOW_DRAG_GAIT, TICK_MS, releaseTicks,
} from './cc-fx-look';
export type { CcKind, CcKindOrNone, CcLook, CcRelease } from './cc-fx-look';
export {
  CC_GYRE_COLOR, CC_LINE_STRIDE, CC_TIER_CAPS, CcLineKind, MAX_CC_PARTS_TOTAL, MAX_CC_SEGS_TOTAL, addOrbit, ccParts, ccReleaseParts, makeCcOut,
} from './cc-fx-parts';
export type { CcOut, CcPart } from './cc-fx-parts';
