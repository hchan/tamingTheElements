import { SimEventKind, type Element, type SimEvent } from '@core/index';
import { ELEMENT_COLORS } from './element-colors';
import { lessonBridge, simEventBridge } from './sim-event-bridge';
import { smoothKindForDef } from './ability-smooth';
import { classicShakeFor, classicWeightFor, holdFramesFor, shakeFor } from './motion';
import { lightFireCore } from './fire-core';
import { RING_KO_WEIGHT, RING_MIN_STRENGTH, SUPER_FLASH_GAP_TICKS, SUPER_GOLD_SPARKS, lifeFraction, popSize, shakeBoost } from './hit-feel';

/**
 * Cosmetic effects driven by sim events. View-only: nothing here touches sim state or the sim RNG
 * streams; particle jitter comes from a private cosmetic stream (`CosmeticRng`).
 */

/** Stable id of a sim event: (tick, sourceId, kind, seq). */
export function eventKey(e: SimEvent): string {
  return `${String(e.tick)}:${String(e.sourceId)}:${String(e.kind)}:${String(e.seq)}`;
}

/** Bounded set of seen event ids (oldest evicted first), so replayed or re-delivered events fire once. */
export class EventDeduper {
  private readonly seen = new Set<string>();

  constructor(private readonly capacity = 512) {}

  /** True the first time an event id is offered, false for repeats still inside the window. */
  firstSeen(e: SimEvent): boolean {
    const key = eventKey(e);
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    if (this.seen.size > this.capacity) {
      const oldest = this.seen.values().next();
      if (!oldest.done) this.seen.delete(oldest.value);
    }
    return true;
  }

  get size(): number {
    return this.seen.size;
  }

  clear(): void {
    this.seen.clear();
  }
}

/** Cosmetic-only xorshift32 stream, independent of the sim streams. */
export class CosmeticRng {
  private state: number;

  constructor(seed = 0x9e3779b9) {
    this.state = seed | 0 || 1;
  }

  /** Float in [0, 1). */
  next(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x | 0;
    return (x >>> 0) / 4294967296;
  }
}

/** Where effects land; the Phaser implementation is `createPhaserFxSink`. */
export interface FxSink {
  /** Additive wash for 2 render frames, then `tint` (CharacterView owns the tint); `holdFrames` holds the wash (heavy hits, view-only). */
  flash(target: number, tint: number, holdFrames?: number): void;
  /** `count` particles flying out; `offsets[2i], offsets[2i + 1]` are unit-ish directions (reused buffer). */
  burst(target: number, offsets: Float32Array, count: number, color: number, element?: Element): void;
  /** One static spark for 100 ms: the reduced-motion stand-in for `burst`. */
  spark(target: number, color: number, element?: Element, attacker?: number): void;
  shake(durationMs: number, intensity: number): void;
  /** Renderer-only camera punch-in on a KO (optional; EventFx never calls it under reduced motion). */
  koPunch?(target?: number): void;
  /** Renderer-only KO desaturation wash (optional; EventFx never calls it under reduced motion). */
  koWash?(): void;
  /** Shockwave ring at `target` in `color` for a heavy hit (weight 2), super (3) or KO (4); optional, never called under reduced motion. */
  ring?(target: number, color: number, weight: number): void;
  /** Super hit on `target`: oversized gold number sized by `fraction` of its life, a gold spark burst and (when `flash`) one screen pulse; optional, never called under reduced motion except `reduced` true for the still number. */
  superHit?(target: number, amount: number, fraction: number, flash: boolean, reduced: boolean): void;
  /** Directional spark fan from `target` away from `attacker` in `color`, by strength 0..3 (optional; never called under reduced motion). */
  streaks?(attacker: number, target: number, color: number, strength: number, element?: Element): void;
  /** Squash-and-recoil of `target` away from `attacker` over the hit-stop and just after, by strength 0..3 (optional; never called under reduced motion). */
  recoil?(attacker: number, target: number, strength: number): void;
  /** Attacker steps towards `target` as the blow lands, by strength 0..3 (optional; never called under reduced motion). */
  lunge?(attacker: number, target: number, strength: number): void;
  /** Hit-stop jitter on `target` while the view tick is below `untilTick` (the freeze deadline, W.tick units). */
  jitter(target: number, untilTick: number): void;
  /** Painted element impact strip played once over `target` (optional; skipped under reduced motion by EventFx). */
  impact?(target: number, element: Element): void;
  /** Pale-blue crystal shards plus a lingering frost ring under `target` for a water hit (optional; never called under reduced motion). */
  frost?(target: number): void;
  /** Element signature burst on `target` for a fire, earth, air or void hit (flame tongues, rock chunks, air slashes, void implosion); optional, never called under reduced motion. */
  signature?(target: number, element: Element): void;
  /** Larger damage pop over `target` at font size `size` (optional; never called under reduced motion or for supers). */
  pop?(target: number, amount: number, size: number): void;
  /** Floating damage number over `target`. */
  number(target: number, amount: number, scaled: boolean, counter: boolean): void;
  /**
   * The super cinematic for `caster` (Arcade): from view tick `fromTick` until `untilTick`, the freeze deadline in W.tick
   * units; `reduced` drops its motion (no slide, no punch-in) and keeps the dim, band and name.
   */
  superCut(caster: number, fromTick: number, untilTick: number, reduced: boolean, superId?: number): void;
}

/** Classic hits: six particles, a shake scaled by damage (80 ms at 5) and a red-ish tint after the white flash. */
export const HIT_PARTICLES = 6;
export const CLASSIC_HIT_TINT = 0xff3a3a;
const CLASSIC_SPARK = 0xffddaa;
/** Arcade sparks by hit strength (light, medium, heavy, super); FUN-DESIGN section 3. */
export const SPARKS_BY_STRENGTH = [6, 10, 16, 24] as const;
/** Arcade shake by hit strength: a small nudge for light (QA r34), then medium, heavy, super; KO has its own. */
export const SHAKE_BY_STRENGTH: readonly ([number, number] | null)[] = [[55, 0.0016], [70, 0.0026], [110, 0.0045], [250, 0.008]];
export const KO_SHAKE: readonly [number, number] = [300, 0.01];
/** `hitStop.cause` of the super freeze and of the KO stop (src/core/data/arcade.ts HitStopCause). */
const SUPER_CAUSE = 2;
const KO_CAUSE = 3;
const SUPER_GOLD = 0xd9b24c;
const MAX_SPARKS = SPARKS_BY_STRENGTH[3];

export { ELEMENT_COLORS };

export interface FxOptions {
  readonly reducedMotion: () => boolean;
  /** Arcade match: `hitConfirmed` drives the hit feedback (its paired `damage` is skipped). */
  readonly arcade?: boolean;
  /** Element of a character (for the hit colour), or undefined when it has no view. */
  readonly elementOf?: (id: number) => Element | undefined;
  /** Max life of a character (the super number scales by the share of it a hit takes). */
  readonly maxLifeOf?: (id: number) => number | undefined;
  /** Elemental sound cue for a hit (the attacker's element); view-only, called once per hit. */
  readonly sfx?: (kind: 'hit', element: Element) => void;
  readonly rng?: CosmeticRng;
  readonly deduper?: EventDeduper;
}

/**
 * Turns sim events into effects once each. Reduced motion keeps the flash and the damage number but drops shake,
 * jitter and flying particles (one static spark instead in Arcade).
 */
export class EventFx {
  private readonly rng: CosmeticRng;
  private readonly deduper: EventDeduper;
  private readonly offsets = new Float32Array(MAX_SPARKS * 2);
  /** Last `hitConfirmed` (tick, source, victim, strength), to pair it with the `hitStop` that follows it. */
  private hitTick = -1;
  private hitSource = -1;
  /** The `superId` of the latest `superStarted` (it precedes its freeze's `hitStop` in the same step). */
  private superId = 0;
  private hitTarget = -1;
  private hitStrength = 0;
  private hitColor = 0;
  private lastSuperFlash = -1e9;
  /** Tick of the latest spin-ability hit per attacker id (for telling pulse 1 from pulses 2..). */
  private readonly lastSpinHit = new Map<number, number>();

  constructor(
    private readonly sink: FxSink,
    private readonly opts: FxOptions,
  ) {
    this.rng = opts.rng ?? new CosmeticRng();
    this.deduper = opts.deduper ?? new EventDeduper();
  }

  consume(events: readonly SimEvent[]): void {
    for (const e of events) {
      const k = e.kind; lessonBridge(e);
      if (k === SimEventKind.superStarted) { this.superId = e['superId'] ?? 0; if (this.deduper.firstSeen(e)) simEventBridge(e); }
      if (k === SimEventKind.damage ? this.opts.arcade === true : k !== SimEventKind.hitConfirmed && k !== SimEventKind.hitStop) continue;
      if (!this.deduper.firstSeen(e)) continue;
      if (k === SimEventKind.damage || k === SimEventKind.hitConfirmed) this.opts.sfx?.('hit', this.opts.elementOf?.(e['attacker'] ?? -1) ?? 'void');
      if (k === SimEventKind.damage) this.classicHit(e['target'] ?? -1, e['amount'] ?? 5, e['attacker'] ?? -1);
      else if (k === SimEventKind.hitConfirmed) { simEventBridge(e); this.arcadeHit(e); } else this.hitStop(e);
    }
  }

  private fill(count: number): Float32Array {
    for (let i = 0; i < count * 2; i++) this.offsets[i] = this.rng.next() * 2 - 1;
    return this.offsets;
  }

  private classicHit(target: number, amount: number, attacker: number): void {
    this.sink.flash(target, CLASSIC_HIT_TINT, this.opts.reducedMotion() ? 0 : holdFramesFor(classicWeightFor(amount)));
    if (this.opts.reducedMotion()) {
      this.sink.spark(target, CLASSIC_SPARK);
      return;
    }
    const el = this.opts.elementOf?.(attacker);
    if (el) this.sink.impact?.(target, el);
    const weight = Math.min(3, classicWeightFor(amount));
    this.sink.streaks?.(attacker, target, CLASSIC_SPARK, weight);
    this.sink.recoil?.(attacker, target, weight);
    this.sink.burst(target, this.fill(HIT_PARTICLES), HIT_PARTICLES, CLASSIC_SPARK, el);
    const s = classicShakeFor(amount);
    this.sink.shake(s.durationMs, s.intensity);
  }

  private arcadeHit(e: SimEvent): void {
    const target = e['target'] ?? -1;
    const strength = Math.min(3, Math.max(0, e['strength'] ?? 0));
    const color = ELEMENT_COLORS[this.opts.elementOf?.(e['attacker'] ?? -1) ?? 'void'];
    if (this.spinRepeat(e)) {
      this.spinPulse(e, target, strength, color);
      return;
    }
    this.hitTick = e.tick;
    this.hitSource = e.sourceId;
    this.hitTarget = target;
    this.hitStrength = strength;
    this.hitColor = color;
    this.sink.flash(target, color, this.opts.reducedMotion() ? 0 : holdFramesFor(strength));
    // A super hit shows the big gold number only (the small white one would print over its middle, qa-r18).
    // A plain hit with a damage pop shows that one number (it lingers), so the HUD number would only double it (QA r39).
    const dealt = (e['amount'] ?? 0) > 0;
    const popped = dealt && !this.opts.reducedMotion() && strength < 3 && (e['scalePm'] ?? 1000) >= 1000 && this.sink.pop !== undefined;
    if (dealt && !(strength === 3 && this.sink.superHit) && !popped) this.sink.number(target, e['amount'] ?? 0, (e['scalePm'] ?? 1000) < 1000, e['counter'] === 1);
    const reduced = this.opts.reducedMotion();
    if (strength === 3) this.superHit(e, target, reduced);
    if (reduced) {
      this.sink.spark(target, color, this.opts.elementOf?.(e['attacker'] ?? -1), e['attacker'] ?? -1);
      return;
    }
    if (dealt && strength < 3 && (e['scalePm'] ?? 1000) >= 1000) this.sink.pop?.(target, e['amount'] ?? 0, popSize(strength));
    const el = this.opts.elementOf?.(e['attacker'] ?? -1);
    if (el) this.sink.impact?.(target, el);
    this.sink.streaks?.(e['attacker'] ?? -1, target, color, strength, el);
    this.sink.recoil?.(e['attacker'] ?? -1, target, strength); this.sink.lunge?.(e['attacker'] ?? -1, target, strength);
    if (strength >= RING_MIN_STRENGTH) this.sink.ring?.(target, color, strength);
    const n = SPARKS_BY_STRENGTH[strength] ?? HIT_PARTICLES; this.sink.burst(target, this.fill(n), n, color, el);
    const core = lightFireCore(el, strength); if (core !== undefined) this.sink.spark(target, core, el, e['attacker'] ?? -1);
    // Water hits (Ice Shock, Shards of Ice) leave a pale frost ring and a white-blue crystal burst, even on a light hit (QA r22).
    if (el === 'water' && strength < 3) {
      if (strength < RING_MIN_STRENGTH) this.sink.ring?.(target, FROST, 1);
      this.sink.burst(target, this.fill(FROST_SPARKS), FROST_SPARKS, FROST, el);
      this.sink.frost?.(target);
    }
    // Fire, earth, air and void get their own mark from a medium hit up (specials), so each element's hit reads apart (QA r24).
    if (el && el !== 'water' && strength < 3) this.sink.signature?.(target, el);
    if (strength === 3) this.sink.burst(target, this.fill(SUPER_GOLD_SPARKS), SUPER_GOLD_SPARKS, SUPER_GOLD, el);
  }

  /** True when this hit is pulse 2.. of a spin ability (Hurricane) by the same attacker; records the hit either way. */
  private spinRepeat(e: SimEvent): boolean {
    if (smoothKindForDef(e['ability'] ?? -1) !== 'spin') return false;
    const attacker = e['attacker'] ?? -1;
    const last = this.lastSpinHit.get(attacker);
    this.lastSpinHit.set(attacker, e.tick);
    return last !== undefined && e.tick >= last && e.tick - last <= SPIN_REPEAT_WINDOW_TICKS;
  }

  /**
   * A later pulse of a spin: the damage number and a small soft ring and spark, with no flash, shake, jitter or hit
   * freeze (hitTick is cleared so the paired hitStop does nothing). Reduced motion keeps only the number and one still spark.
   */
  private spinPulse(e: SimEvent, target: number, strength: number, color: number): void {
    this.hitTick = -1;
    this.hitTarget = target;
    this.hitStrength = strength;
    this.hitColor = color;
    if ((e['amount'] ?? 0) > 0) this.sink.number(target, e['amount'] ?? 0, (e['scalePm'] ?? 1000) < 1000, e['counter'] === 1);
    const el = this.opts.elementOf?.(e['attacker'] ?? -1);
    if (this.opts.reducedMotion()) {
      this.sink.spark(target, color, el, e['attacker'] ?? -1);
      return;
    }
    this.sink.ring?.(target, color, 1);
    this.sink.burst(target, this.fill(SPIN_PULSE_SPARKS), SPIN_PULSE_SPARKS, color, el);
  }

  /** The super's own punch beyond the shared hit feedback: a big gold number and (once per super) a screen pulse. */
  private superHit(e: SimEvent, target: number, reduced: boolean): void {
    const amount = e['amount'] ?? 0;
    const due = e.tick - this.lastSuperFlash >= SUPER_FLASH_GAP_TICKS || e.tick < this.lastSuperFlash;
    if (due) this.lastSuperFlash = e.tick;
    const flash = due && !reduced;
    this.sink.superHit?.(target, amount, lifeFraction(amount, this.opts.maxLifeOf?.(target)), flash, reduced);
  }

  /**
   * The stop that follows a hit: victim jitter for the freeze, and the shake by strength (or the KO shake). The super
   * freeze (emitted right after `superStarted`, with the caster as its source) is the super cinematic instead; it does
   * not shake (only a hit's own stop does, so no stale strength from an earlier hit).
   */
  private hitStop(e: SimEvent): void {
    const reduced = this.opts.reducedMotion();
    const until = e.tick + 1 + (e['ticks'] ?? 0);
    const cause = e['cause'];
    if (cause === SUPER_CAUSE) {
      this.sink.superCut(e.sourceId, e.tick, until, reduced, this.superId);
      return;
    }
    const paired = e.tick === this.hitTick && e.sourceId === this.hitSource;
    if (!reduced && paired) this.sink.jitter(this.hitTarget, until);
    const s = cause === KO_CAUSE ? KO_SHAKE : paired ? SHAKE_BY_STRENGTH[this.hitStrength] : null;
    const shake = s ? shakeFor(s[0], s[1], reduced) : null;
    if (shake) this.sink.shake(shake.durationMs, cause === KO_CAUSE ? shake.intensity : shake.intensity * shakeBoost(this.hitStrength));
    if (!reduced && cause === KO_CAUSE) {
      this.sink.koPunch?.(paired ? this.hitTarget : undefined);
      this.sink.koWash?.();
      if (paired) this.sink.ring?.(this.hitTarget, this.hitColor, RING_KO_WEIGHT);
    }
  }
}

/** Repeat pulses of one spin (Hurricane hits every 500 ms for 3 s) count as one hit while each follows the last within this many ticks (1500 ms at 50 Hz). */
export const SPIN_REPEAT_WINDOW_TICKS = 75;
/** Sparks in the soft pulse that replaces the full hit effect on pulses 2.. of a spin. */
export const SPIN_PULSE_SPARKS = 3;

/** Frost-white blue of the water hit's crystal burst and ring, and how many crystals it throws. */
const FROST = 0xdff4ff;
const FROST_SPARKS = 6;

export { createPhaserFxSink, SPARK_POOL, type FxTarget, type FxPoint } from './phaser-fx-sink';
