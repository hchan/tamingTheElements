import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import { orbRect } from './magic-orbs-view';
import { ORB_CLEAR_GAP, ORB_RECTS_KEY } from './orb-clear';
import { CALL_HEAD_GAP, placeCall } from './tag-fx';
import { mountTagView, tagState } from './tag-view';

/** team-select-and-tag-text-overlap-1227: the rising "<NAME> IN!" call brushed the magic orb row under the life bar. */

/** The rows as they are drawn: at rest, and pushed down by a status chip under the bar. */
const CHIP = [{ y: 129, h: 20 }];
const ROWS = { rest: [orbRect(0), orbRect(1)], chip: [orbRect(0, CHIP), orbRect(1, CHIP)] };

describe('placeCall with the orb rows', () => {
  const out = { x: 0, y: 0 };
  it.each([[0, 200], [1, 1080]])('stops under the row on side %i', (team, headX) => {
    for (const rows of Object.values(ROWS)) {
      const row = rows[team] as { y: number; h: number };
      const { y } = placeCall(headX, row.y + CALL_HEAD_GAP, 140, 60, [], out, 640, rows);
      expect(y - 30).toBe(row.y + row.h + ORB_CLEAR_GAP);
    }
  });
  it('leaves a call that is already below the row where it was', () => {
    expect(placeCall(200, 500, 140, 60, [], out, 640, ROWS.chip).y).toBe(500 - CALL_HEAD_GAP);
  });
});

interface Box { x: number; y: number; scaleX: number; visible: boolean; text: string; readonly width: number; readonly height: number; readonly displayWidth: number; readonly displayHeight: number }

/** A game object whose setters chain; it keeps the position, scale and words, so the call's drawn box can be read back. */
function fakeObject(): Box {
  const o = {
    x: 0, y: 0, scaleX: 1, visible: true, text: '', width: 300, height: 60,
    get displayWidth(): number { return this.width * this.scaleX; },
    get displayHeight(): number { return this.height * this.scaleX; },
  };
  const set: Record<string, (...a: never[]) => void> = {
    setPosition: (x: number, y: number) => { o.x = x; o.y = y; },
    setScale: (s: number) => { o.scaleX = s; },
    setVisible: (v: boolean) => { o.visible = v; },
    setText: (t: string) => { o.text = t; },
  };
  const proxy: Box = new Proxy(o, {
    get(target, key: string) {
      if (key in target) return Reflect.get(target, key) as unknown;
      return (...a: never[]) => { set[key]?.(...a); return proxy; };
    },
  });
  return proxy;
}

function fakeScene(registry: Map<string, unknown>): Phaser.Scene {
  const handlers = new Map<string, () => void>();
  const events = {
    on: (name: string, fn: () => void) => { handlers.set(name, fn); return events; },
    once: () => events,
    off: () => events,
  };
  return {
    events,
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => registry.set(k, v), remove: (k: string) => registry.delete(k) },
    sys: { isActive: () => true },
    scale: { width: 1280, height: 720, displaySize: { width: 1280 } },
    cameras: { main: { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 } },
    add: { graphics: fakeObject, text: fakeObject },
  } as unknown as Phaser.Scene;
}

const chr = (id: number, team: number, sprite: string, x: number, benched: boolean): RenderCharacter => ({
  id, team, sprite, dir: 0, flags: benched ? EntityFlag.alive | EntityFlag.benched : EntityFlag.alive,
  x, y: 260, px: x, py: 260, w: 80, h: 80, hp: 1000, maxHp: 1000, restCap: 1000, element: 'fire',
});

describe('the "<NAME> IN!" call over the orb row', () => {
  const cases = [2, 3].flatMap((size) => [0, 1].flatMap((team) => ['rest', 'chip'].map((at) => ({ size, team, at: at as keyof typeof ROWS }))));
  it.each(cases)('stays under the row ($size v $size, side $team, $at)', ({ size, team, at }) => {
    let tick = 100;
    const sides = [{ x: 150, names: ['sindarosa', 'pax', 'curomo'] }, { x: 1050, names: ['fiara', 'lavax', 'echo'] }];
    const chars = sides.flatMap((s, t) => s.names.slice(0, size).map((n, i) => chr(t * 3 + i, t, n, s.x, i > 0)));
    const view = {
      get tick() { return tick; },
      forEachCharacter: (visit: (c: RenderCharacter) => void) => { for (const c of chars) visit(c); },
      actionBar: () => ({ tick, swapReadyTick: 0 }),
    } as unknown as RenderView;
    const registry = new Map<string, unknown>([[ORB_RECTS_KEY, ROWS[at]]]);
    const arena = fakeScene(registry);
    const consume = mountTagView(arena, fakeScene(registry), view, () => {}, () => ({ reduceMotion: false, highContrast: false }));
    // The entering hero was knocked in (from a dead one), so the call is the name.
    const from = chars.find((c) => c.id === team * 3) as { flags: number };
    from.flags = EntityFlag.alive | EntityFlag.dead;
    consume?.([{ tick, sourceId: team * 3 + 1, kind: SimEventKind.tagIn, seq: 0, from: team * 3, to: team * 3 + 1, team, entrance: 1 } as SimEvent]);
    const row = ROWS[at][team] as { y: number; h: number };
    // From the pop-in (drawn larger) to settled.
    for (const age of [0, 1, 4, 8, 30]) {
      tick = 100 + age;
      const s = tagState(arena);
      expect(s?.call, `age ${String(age)}`).toMatch(/ IN!$/);
      expect(s?.callBox.y, `age ${String(age)}`).toBeGreaterThanOrEqual(row.y + row.h);
    }
  });
});
