import type Phaser from 'phaser';
import { SimEventKind, TRAP_BOX_PX, TrapKind, TrapReason, type RenderView, type SimEvent } from '@core/index';
import { mute } from './grim-fx';
import { hash01 } from './int-hash';
import { SWARM_MOTES, moteAt } from './mote-swarm-paint';
import { TAU } from './tau';
import { TRAP_COLORS } from './trap-fx';

/**
 * How a Mote Swarm goes (view only): `scattered` (a hit or a Cleanse broke it) throws torn splinters outward on every bearing;
 * `faded` (it ran out, or its owner fell) lets the motes stop, sink and turn to ash. Told apart by shape and direction, not
 * colour. Reduced motion holds one still pose of each and only dims it. Aged by the sim tick, so it holds while paused.
 */
export type SwarmEnd = 'scattered' | 'faded';
export const SWARM_END_TICKS = 36;

const OUTLINE = 0x0a0604;
const SPLINTERS = 14;
/** With the swarm's near motes, in front of the fighters (trap-life-pips' front layer). */
const DEPTH = 2;

export function swarmEndOf(e: SimEvent): SwarmEnd | undefined {
  if (e.kind !== SimEventKind.trapTriggered || e['trap'] !== TrapKind.minion) return undefined;
  return e['reason'] === TrapReason.broken ? 'scattered' : 'faded';
}

/** One frame of the effect centred on (cx, cy), `k` 0..1 of the way through; `base` is the swarm's colour. */
export function paintSwarmEnd(g: Phaser.GameObjects.Graphics, cx: number, cy: number, end: SwarmEnd, k: number, base: number, reduced: boolean): void {
  const at = reduced ? 0.5 : k;
  const a = 1 - k * k;
  if (end === 'scattered') {
    const body = mute(base, 0.45, 0.7);
    const out = 26 + 96 * (1 - (1 - at) ** 2);
    for (let i = 0; i < SPLINTERS; i++) {
      const ang = ((i + (hash01(i, 71) - 0.5) * 0.7) / SPLINTERS) * TAU;
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const r = out * (0.7 + hash01(i, 72) * 0.45);
      const x = cx + ux * r;
      const y = cy + uy * r * 0.8;
      // A torn, lopsided shard that tumbles as it flies, with grit dragged behind it (never a shaft and head).
      const spin = hash01(i, 74) * TAU + at * (hash01(i, 75) - 0.5) * 5;
      const shard = (long: number, wide: number): void => {
        const c = Math.cos(spin);
        const s = Math.sin(spin);
        g.fillTriangle(x + c * long, y + s * long, x - c * long * 0.55 - s * wide, y - s * long * 0.55 + c * wide, x - c * long * 0.15 + s * wide * 0.5, y - s * long * 0.15 - c * wide * 0.5);
      };
      const long = 9 + 8 * hash01(i, 76);
      const wide = 5 + 3 * hash01(i, 77);
      g.fillStyle(OUTLINE, 0.9 * a);
      shard(long + 4, wide + 2.5);
      g.fillStyle(body, a);
      shard(long, wide);
      g.fillStyle(OUTLINE, 0.6 * a).fillCircle(x - ux * 17, y - uy * 14, 2 + 1.5 * hash01(i, 78));
      g.fillStyle(body, 0.6 * a).fillCircle(x - ux * 28, y - uy * 22, 1 + hash01(i, 79));
    }
    return;
  }
  const ash = mute(base, 0.3, 0.62);
  for (let i = 0; i < SWARM_MOTES; i++) {
    const m = moteAt(i, 0, 1);
    const x = cx + m.x * (1 - 0.35 * at);
    const y = cy + m.y + 70 * at * at * (0.5 + hash01(i, 73));
    const r = m.r * (1.5 - 0.8 * at);
    g.lineStyle(2, OUTLINE, 0.5 * a).lineBetween(x, y - r, x, y - r - 6 - 14 * at); // the wisp it leaves as it drops
    g.fillStyle(OUTLINE, 0.85 * a).fillCircle(x, y, r + 1.8);
    g.fillStyle(ash, 0.95 * a).fillCircle(x, y, r);
  }
}

/** Draws the ends of this match's swarms; returns the feed for one tick's sim events. */
export function mountSwarmEnds(arena: Phaser.Scene, view: RenderView, reduceMotion: () => boolean): (events: readonly SimEvent[]) => void {
  let g: Phaser.GameObjects.Graphics | undefined;
  let ends: { x: number; y: number; end: SwarmEnd; from: number }[] = [];
  const draw = (): void => {
    g?.clear();
    ends = ends.filter((e) => view.tick >= e.from && view.tick - e.from < SWARM_END_TICKS);
    if (ends.length === 0) return;
    g ??= arena.add.graphics().setDepth(DEPTH);
    const reduced = reduceMotion();
    for (const e of ends) paintSwarmEnd(g, e.x, e.y, e.end, (view.tick - e.from) / SWARM_END_TICKS, TRAP_COLORS[TrapKind.minion] ?? 0xffffff, reduced);
  };
  const off = (): void => {
    arena.events.off('postupdate', draw).off('shutdown', off).off('destroy', off);
    g?.destroy();
    g = undefined;
    ends = [];
  };
  arena.events.on('postupdate', draw);
  arena.events.once('shutdown', off).once('destroy', off);
  return (events) => {
    for (const e of events) {
      const end = swarmEndOf(e);
      if (end !== undefined) ends.push({ x: (e['x'] ?? 0) + TRAP_BOX_PX / 2, y: (e['y'] ?? 0) + TRAP_BOX_PX / 2, end, from: view.tick });
    }
  };
}
