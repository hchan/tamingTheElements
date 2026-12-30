import type Phaser from 'phaser';
import { SimEventKind, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { playerName } from '../platform/local-side';

/**
 * Heal and freeze presentation (idea archon-freeze-heal-remove, slice A). View-only, no new sim events: a heal is an in-play
 * fighter whose hp rose since the last tick with no hit on it that tick (self heals, patch heals and over-time heals all
 * read the same); a "frozen" look is a pale ice rim while a Snag root or hit-stun holds the fighter. Procedural tints and
 * particles only. Reduced motion draws no particles (a static ring and the word stay); high contrast thickens the rim.
 */

/** Soft green of the heal pulse and the pale blue of the hold rim (muted, like the element tints). */
const HEAL_COLOR = 0x7fd48a;
const FROZEN_COLOR = 0xa9d6e8;
/** Ticks the pulse lasts (0.6 s) and the motes it throws up; the fighter slot count matches `MAX_ENTITIES`. */
export const HEAL_TICKS = 30;
export const HEAL_MOTES = 5;
const HEAL_SLOTS = 64;
export const HEALED: Announcement = { key: 'healed', text: 'Healed.', important: false, low: true };

/** Watches hp per fighter slot between ticks; one reusable instance, no allocation per call. */
export class HealWatch {
  /** Last hp per slot. Hp is fractional in the sim: an integer array would drop the fraction and read a heal on every frame. */
  private readonly prev = new Float64Array(HEAL_SLOTS).fill(-1);
  /** Tick each slot's pulse began, -1 for none. */
  readonly since = new Float64Array(HEAL_SLOTS).fill(-1);

  /** The hp gained by fighter `id` this tick when it counts as a heal (0 otherwise); `hit` says a hit landed on it this tick. */
  observe(id: number, hp: number, hit: boolean, tick: number): number {
    const s = id & (HEAL_SLOTS - 1);
    const before = this.prev[s] ?? -1;
    this.prev[s] = hp;
    if (before < 0 || hit || hp <= before) return 0;
    this.since[s] = tick;
    return hp - before;
  }

  private readonly hits = new Uint8Array(HEAL_SLOTS);
  /** What the last frame drew (the probe's read-out); `startFrame` zeroes it. */
  readonly drawn: HealDrawn = { pulses: 0, motes: 0, rims: 0 };

  startFrame(): void {
    this.drawn.pulses = this.drawn.motes = this.drawn.rims = 0;
  }

  /** A new tick's events: marks the fighters a hit landed on (`hitConfirmed.target`), clears the last tick's marks, and forgets everyone on a round start. */
  consume(events: readonly SimEvent[]): void {
    this.hits.fill(0);
    for (const e of events) {
      if (e.kind === SimEventKind.hitConfirmed) this.hits[(e['target'] ?? 0) & (HEAL_SLOTS - 1)] = 1;
      else if (e.kind === SimEventKind.roundStarted) this.reset();
    }
  }

  /**
   * The events an online rollback took back: a fighter whose hit was taken back gets its hp again, which is not a heal.
   * Its next reading is the new baseline. Order does not matter against `consume`.
   */
  takeBack(gone: readonly SimEvent[]): void {
    for (const e of gone) {
      if (e.kind === SimEventKind.damage || e.kind === SimEventKind.hitConfirmed) this.prev[(e['target'] ?? 0) & (HEAL_SLOTS - 1)] = -1;
      else if (e.kind === SimEventKind.hazardHit) this.prev[e.sourceId & (HEAL_SLOTS - 1)] = -1; // names its victim as the source
    }
  }

  /** `observe` with the hit mark of the current tick. */
  read(id: number, hp: number, tick: number): number {
    return this.observe(id, hp, (this.hits[id & (HEAL_SLOTS - 1)] ?? 0) !== 0, tick);
  }

  /** Forgets every fighter (a new round: the refill is not a heal). */
  reset(): void {
    for (let i = 0; i < HEAL_SLOTS; i++) this.forget(i);
  }

  /** Forgets fighter `id` (benched, dead or a new round), so the rest heal and the revive are not read as heals. */
  forget(id: number): void {
    const s = id & (HEAL_SLOTS - 1);
    this.prev[s] = -1;
    this.since[s] = -1;
  }

  /** Pulse progress 0..1 of fighter `id` at view time `clock`, or -1 when none is running. */
  progress(id: number, clock: number): number {
    const from = this.since[id & (HEAL_SLOTS - 1)] ?? -1;
    if (from < 0) return -1;
    const p = (clock - from) / HEAL_TICKS;
    return p >= 1 ? -1 : Math.max(0, p);
  }
}

/** Counters the probe can read. */
export interface HealDrawn {
  pulses: number;
  motes: number;
  rims: number;
}

interface Box { readonly cx: number; readonly by: number; readonly w: number; readonly h: number }

/**
 * Draws fighter's heal pulse (a green ring rising up the body plus motes unless `reduced`), at progress `p` (0..1, or -1: none).
 * Reduced motion keeps one static ring and no motes. Returns nothing; counts into `d`.
 */
export function drawHeal(g: Phaser.GameObjects.Graphics, p: number, box: Box, reduced: boolean, highContrast: boolean, d: HealDrawn): void {
  if (p < 0) return;
  d.pulses++;
  const fade = 1 - p;
  const w = Math.max(highContrast ? 3 : 2, box.w * 0.06);
  const rise = reduced ? 0.5 : p;
  const y = box.by + box.h * (1 - rise);
  g.lineStyle(w, HEAL_COLOR, highContrast ? 1 : 0.35 + 0.55 * fade);
  g.strokeEllipse(box.cx, y, box.w * 0.9, box.h * 0.14);
  if (reduced) return;
  g.fillStyle(HEAL_COLOR, 0.25 + 0.6 * fade);
  for (let i = 0; i < HEAL_MOTES; i++) {
    // fixed offsets per mote (no random, no trig): spread across the width, each climbing at its own pace
    const dx = ((i + 0.5) / HEAL_MOTES - 0.5) * box.w * 0.8;
    const climb = Math.min(1, p * (0.7 + 0.15 * (i % 3)));
    g.fillRect(box.cx + dx - 1.5, box.by + box.h * (1 - climb) - 1.5, 3, 3);
    d.motes++;
  }
}

/** Draws the pale ice rim around a fighter held by a root or hit-stun; static, so it is the same with reduced motion. */
export function drawFrozenRim(g: Phaser.GameObjects.Graphics, held: boolean, box: Box, highContrast: boolean, d: HealDrawn): void {
  if (!held) return;
  d.rims++;
  g.lineStyle(highContrast ? 4 : 2, FROZEN_COLOR, highContrast ? 1 : 0.6);
  g.strokeEllipse(box.cx, box.by + box.h / 2, box.w * 1.05, box.h * 1.05);
}

/** One fighter's heal pulse and frozen rim in one call (the view's per-fighter paint). */
export function drawHealLayer(g: Phaser.GameObjects.Graphics, watch: HealWatch, id: number, clock: number, held: boolean, box: Box, reduced: boolean, highContrast: boolean): void {
  drawHeal(g, watch.progress(id, clock), box, reduced, highContrast, watch.drawn);
  drawFrozenRim(g, held, box, highContrast, watch.drawn);
}

/** What a detected heal says: the live-region line and the chime (`Arena.audio` is the ArenaAudio wrapper; the chime hangs on its AudioManager, `audio.audio`). The HEAL word is the ability cast's own pop (ability-aura-view), so none is added here. With two players at one screen `player` (0 or 1) is who healed. */
export function announceHeal(scene: object, mine: boolean, say: (line: Announcement) => void, player?: number): void {
  say(player === undefined ? HEALED : { ...HEALED, key: `healed${String(player + 1)}`, text: `${playerName(player)} healed.` });
  (scene as { audio?: { audio?: { healed?: (mine: boolean) => void } } }).audio?.audio?.healed?.(mine);
}
