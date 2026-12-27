import {
  CHARACTER_WIDTH, SUPER_SPECS, SimEventKind, SuperShape, arcadePlayfield,
  type Element, type RenderCharacter, type RenderView, type SimEvent, type SuperSpec,
} from '@core/index';

/**
 * Where each live super damages, for the fight scene to draw (`super-area-view.ts`). The sim runs a super as an `effect`
 * entity that `RenderView` does not expose, so this rebuilds its box from `superStarted`, the caster and the game clock,
 * the way `core/sim/systems/arcade/super.ts` places it. super-area.test.ts compares the two tick by tick, which also pins
 * the two numbers mirrored here.
 */

/** Core's SUPER_QUAKE_RING_PX and SUPER_TIDE_SPEED_PX (not exported from core/index). */
export const QUAKE_RING_PX: readonly number[] = [160, 320, 480];
export const TIDE_SPEED_PX = 20;

export interface SuperArea {
  readonly shape: SuperSpec['shape'];
  readonly element: Element;
  /** The caster's cast facing (dir8, cardinal). */
  readonly dir: number;
  /** Game ticks the box has been live. */
  readonly age: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

type Box = { x: number; y: number; w: number; h: number };

interface Live extends Box {
  readonly spec: SuperSpec;
  readonly shape: SuperSpec['shape'];
  readonly element: Element;
  readonly dir: number;
  /** The first game tick the box is live on. */
  readonly spawn: number;
  /** Which placement the box is on (Vortex pulse, Quake ring); -1 before the first. */
  placed: number;
  age: number;
}

const unit = (dir: number): { dx: number; dy: number } => ({ dx: dir === 0 ? 1 : dir === 4 ? -1 : 0, dy: dir === 6 ? 1 : dir === 2 ? -1 : 0 });

/** The box as cast: the beam band and the tide wall; the square shapes are placed as they pulse. */
function castBox(spec: SuperSpec, c: RenderCharacter): Box {
  const a = arcadePlayfield();
  const { dx, dy } = unit(c.dir);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const size = spec.size;
  if (spec.shape === SuperShape.beam) {
    if (dx !== 0) return { x: dx > 0 ? cx : a.x, y: cy - size / 2, w: dx > 0 ? a.x + a.w - cx : cx - a.x, h: size };
    return { x: cx - size / 2, y: dy > 0 ? cy : a.y, w: size, h: dy > 0 ? a.y + a.h - cy : cy - a.y };
  }
  if (spec.shape === SuperShape.tide) {
    if (dx !== 0) return { x: dx > 0 ? c.x + c.w : c.x - size, y: a.y, w: size, h: a.h };
    return { x: a.x, y: dy > 0 ? c.y + c.h : c.y - size, w: a.w, h: size };
  }
  return { x: 0, y: 0, w: 0, h: 0 };
}

/** Moves or re-places `l` for its current `age`; `c` is the caster this tick. */
function advance(l: Live, c: RenderCharacter, from: Box): void {
  const { spec } = l;
  if (spec.shape === SuperShape.tide) {
    const { dx, dy } = unit(l.dir);
    l.x = from.x + dx * TIDE_SPEED_PX * (l.age + 1);
    l.y = from.y + dy * TIDE_SPEED_PX * (l.age + 1);
    return;
  }
  if (spec.shape === SuperShape.beam) return;
  let pulse = Math.floor(l.age / spec.every);
  if (spec.shape === SuperShape.quake) pulse = Math.min(pulse, QUAKE_RING_PX.length - 1);
  if (pulse === l.placed) return;
  l.placed = pulse;
  const side = spec.shape === SuperShape.vortex
    ? spec.size
    : Math.floor(((QUAKE_RING_PX[pulse] ?? 0) * spec.scalePm) / 1000) + Math.max(0, c.w - CHARACTER_WIDTH);
  l.x = c.x + (c.w - side) / 2;
  l.y = c.y + (c.h - side) / 2;
  l.w = side;
  l.h = side;
}

export function createSuperAreas(view: RenderView): {
  consume(events: readonly SimEvent[]): void;
  /** Drops the boxes of the supers an online rollback took back. */
  withdraw(gone: readonly SimEvent[]): void;
  areas(): readonly SuperArea[];
} {
  /** By caster id: the live record and the box it was cast with. */
  const live = new Map<number, { l: Live; from: Box }>();
  let shown: SuperArea[] = [];
  const find = (id: number): RenderCharacter | undefined => {
    let found: RenderCharacter | undefined;
    view.forEachCharacter((c) => { if (c.id === id) found = { ...c }; });
    return found;
  };
  return {
    consume(events): void {
      const clock = view.gameClock?.tick;
      if (clock === undefined) return;
      for (const e of events) {
        if (e.kind === SimEventKind.superEnded) live.delete(e.sourceId);
        else if (e.kind === SimEventKind.roundStarted) live.clear();
        else if (e.kind === SimEventKind.superStarted) {
          const c = find(e.sourceId);
          const spec = SUPER_SPECS[e['superId'] ?? 0];
          if (!c || !spec) continue;
          const from = castBox(spec, c);
          // The clock has stepped once past the cast and now stands through the freeze: that is the box's first live tick.
          live.set(e.sourceId, { l: { ...from, spec, shape: spec.shape, element: c.element, dir: c.dir, spawn: clock, placed: -1, age: -1 }, from: { ...from } });
        }
      }
      shown = [];
      for (const [id, { l, from }] of live) {
        const age = clock - 1 - l.spawn;
        const c = find(id);
        // A super whose end never arrives (a rolled-back cast online) still dies on its own.
        if (!c || age > maxAge(l.spec)) { live.delete(id); continue; }
        if (age < 0) continue;
        if (age !== l.age) {
          l.age = age;
          advance(l, c, from);
        }
        shown.push(l);
      }
    },
    withdraw(gone): void {
      for (const e of gone) if (e.kind === SimEventKind.superStarted) live.delete(e.sourceId);
    },
    areas: () => shown,
  };
}

/** A generous upper bound on a super's live ticks: the tide crosses the whole arena and then fires its icicles out. */
function maxAge(spec: SuperSpec): number {
  return spec.shape === SuperShape.tide ? Math.ceil((arcadePlayfield().w + spec.size) / TIDE_SPEED_PX) + 1 + spec.icicles * 4 : spec.active;
}
