import { describe, expect, it } from 'vitest';
import { EntityFlag, type RenderCharacter, type RenderView } from '@core/index';
import type { StatusCueElement, StatusCueKind } from './status-fx';
import { mountStatusFxView, statusFxState } from './status-fx-view';
import { fakeScene } from './terrain-view-testkit';

const FREEZE = 5;

interface St { id: number; startTick: number; expireTick: number }

function setup() {
  let tick = 100;
  let statuses: St[] = [];
  let round: number | undefined;
  const hero = { id: 0, team: 0, flags: EntityFlag.alive, x: 80, y: 300, w: 80, h: 80 } as RenderCharacter;
  const view = {
    get tick() { return tick; },
    arcade: () => (round === undefined ? undefined : { round }),
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { visit(hero); },
    forEachStatus: (_id: number, visit: (s: St) => void) => { statuses.forEach(visit); },
  } as unknown as RenderView;
  const arena = fakeScene();
  const load = arena.scene.load as unknown as Record<string, unknown>;
  Object.assign(load, { on: () => load, once: () => load, off: () => load, isLoading: () => true });
  const cues: [StatusCueKind, StatusCueElement][] = [];
  mountStatusFxView(arena.scene, view, () => false, (k, e) => cues.push([k, e]));
  return {
    arena, cues,
    frame: (t: number) => { tick = t; arena.events.emit('postupdate', 0, 16); },
    set: (s: St[]) => { statuses = s; },
    round: (n: number) => { round = n; },
  };
}

describe('status-fx-view probe', () => {
  it('is undefined before mount and after shutdown', () => {
    const bare = fakeScene();
    expect(statusFxState(bare.scene)).toBeUndefined();
    const t = setup();
    expect(statusFxState(t.arena.scene)).toEqual({ loops: [], bursts: [], fades: [], rings: [] });
    t.arena.events.emit('shutdown');
    expect(statusFxState(t.arena.scene)).toBeUndefined();
    expect(t.arena.events.count).toBe(0);
  });

  it('unmounts on destroy too', () => {
    const t = setup();
    t.arena.events.emit('destroy');
    expect(statusFxState(t.arena.scene)).toBeUndefined();
  });

  it('lists a burst and a loop for an applied status and fires the apply sfx once', () => {
    const t = setup();
    t.frame(100);
    t.set([{ id: FREEZE, startTick: 101, expireTick: 400 }]);
    t.frame(101);
    t.frame(102);
    const p = statusFxState(t.arena.scene);
    expect(p?.bursts.map((b) => [b.id, b.status])).toEqual([[0, FREEZE]]);
    expect(p?.loops.map((l) => [l.id, l.status])).toEqual([[0, FREEZE]]);
    expect(t.cues).toEqual([['hit', 'water']]);
  });

  it('draws a silent seal loop for the hidden CC ward (14)', () => {
    const t = setup();
    t.frame(100);
    t.set([{ id: 14, startTick: 101, expireTick: 400 }]);
    t.frame(101);
    t.frame(130);
    expect(statusFxState(t.arena.scene)?.loops.map((l) => [l.id, l.status])).toEqual([[0, 14]]);
    expect(t.cues).toEqual([]);
  });

  it('lists a fade and fires the expire sfx when the status ends', () => {
    const t = setup();
    t.set([{ id: FREEZE, startTick: 101, expireTick: 400 }]);
    t.frame(101);
    t.frame(120);
    t.cues.length = 0;
    t.set([]);
    t.frame(130);
    expect(statusFxState(t.arena.scene)?.fades.map((f) => f.status)).toEqual([FREEZE]);
    expect(t.cues).toEqual([['cleanse', 'water']]);
  });

  it('shows and sounds no expiry when a new round takes the status away, but does for one that ends in the round', () => {
    const t = setup();
    t.round(1);
    t.set([{ id: FREEZE, startTick: 101, expireTick: 400 }]);
    t.frame(101);
    t.frame(120);
    t.cues.length = 0;
    t.round(2);
    t.set([]);
    t.frame(121);
    t.frame(122);
    expect(statusFxState(t.arena.scene)?.fades).toEqual([]);
    expect(t.cues).toEqual([]);
    t.set([{ id: FREEZE, startTick: 130, expireTick: 400 }]);
    t.frame(130);
    t.cues.length = 0;
    t.set([]);
    t.frame(140);
    expect(statusFxState(t.arena.scene)?.fades.map((f) => f.status)).toEqual([FREEZE]);
    expect(t.cues).toEqual([['cleanse', 'water']]);
  });
});
