import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, type RenderArcade, type RenderCharacter, type RenderView } from '@core/index';
import { HEAL_PULSE_TICKS } from './own-element-fx';
import { mountOwnElementView, ownElementState } from './own-element-view';

/** Minimal chainable emitter (on, once, off, emit) that counts its listeners. */
class Emitter {
  private readonly map = new Map<string, { fn: (...a: unknown[]) => void; once: boolean }[]>();
  on(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: false }]);
    return this;
  }
  once(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, once: true }]);
    return this;
  }
  off(name: string, fn: (...a: unknown[]) => void): this {
    this.map.set(name, (this.map.get(name) ?? []).filter((l) => l.fn !== fn));
    return this;
  }
  emit(name: string, ...args: unknown[]): void {
    const ls = this.map.get(name) ?? [];
    this.map.set(name, ls.filter((l) => !l.once));
    for (const l of ls) l.fn(...args);
  }
  get count(): number {
    let n = 0;
    for (const ls of this.map.values()) n += ls.length;
    return n;
  }
}

interface Fake {
  destroyed: boolean;
  calls: string[];
}

/** A Graphics whose every setter chains and whose draw calls are recorded (cleared by `clear`). */
function fakeGraphics(made: Fake[]): Fake {
  const o: Fake = { destroyed: false, calls: [] };
  const proxy: Fake = new Proxy(o, {
    get(target, key: string) {
      if (key in target) return target[key as keyof Fake];
      if (key === 'destroy') return () => { o.destroyed = true; };
      if (key === 'clear') return () => { o.calls = []; return proxy; };
      return (...args: unknown[]) => {
        if (key !== 'setDepth' && key !== 'setBlendMode') o.calls.push(`${key}(${args.join(',')})`);
        return proxy;
      };
    },
  });
  made.push(proxy);
  return proxy;
}

function fakeScene(): { scene: Phaser.Scene; events: Emitter; made: Fake[] } {
  const events = new Emitter();
  const made: Fake[] = [];
  const scene = { events, add: { graphics: () => fakeGraphics(made) } } as unknown as Phaser.Scene;
  return { scene, events, made };
}

/** Stage 2 = water (patch 0 spans x 100..200, y 100..200). */
const PATCHES = [100, 100, 100, 100, 0, 0, 0, 0];

function hero(over: Partial<RenderCharacter> = {}): RenderCharacter {
  return { id: 1, team: 0, element: 'water', x: 120, y: 120, w: 20, h: 30, hp: 50, flags: 0, ...over } as unknown as RenderCharacter;
}

function mount(opts: { stage?: number; arcade?: boolean; reduceMotion?: boolean; element?: RenderCharacter['element'] } = {}) {
  let tick = 10;
  const heroes: RenderCharacter[] = [hero(opts.element ? { element: opts.element } : {})];
  const arcade = { stage: opts.stage ?? 2, patches: PATCHES, patchCount: 1 } as unknown as RenderArcade;
  const hasArcade = opts.arcade ?? true;
  const prefs = { reduceMotion: opts.reduceMotion ?? false };
  const view = {
    get tick() { return tick; },
    arcade: () => (hasArcade ? arcade : undefined),
    forEachCharacter: (fn: (c: RenderCharacter) => void) => { for (const c of heroes) fn(c); },
  } as unknown as RenderView;
  const arena = fakeScene();
  mountOwnElementView(arena.scene, view, () => prefs.reduceMotion);
  return {
    arena, heroes, prefs,
    state: () => {
      const st = ownElementState(arena.scene);
      if (!st) throw new Error('not mounted');
      return st;
    },
    frame: (t?: number) => { if (t !== undefined) tick = t; arena.events.emit('postupdate', 0, 16); },
  };
}

describe('own-element view: who is drawn', () => {
  it('has an empty probe and makes no object before the first frame', () => {
    const m = mount();
    expect(m.arena.made).toHaveLength(0);
    expect(m.state()).toMatchObject({ active: [], parts: 0 });
  });

  it('draws a water hero standing on a water patch, into two Graphics', () => {
    const m = mount();
    m.frame();
    expect(m.state().active).toEqual([{ id: 1, team: 0, kind: 2, age: 0, pulse: false }]);
    expect(m.state().parts).toBeGreaterThan(0);
    expect(m.arena.made).toHaveLength(2);
  });

  it('draws nothing for a hero off the patch or of another element', () => {
    const m = mount();
    m.heroes[0] = hero({ x: 400 });
    m.frame();
    expect(m.state().active).toEqual([]);
    m.heroes[0] = hero({ element: 'fire' });
    m.frame();
    expect(m.state().active).toEqual([]);
  });

  it('draws nothing for a benched or a dead hero', () => {
    const m = mount();
    for (const flag of [EntityFlag.benched, EntityFlag.dead]) {
      m.heroes[0] = hero({ flags: flag });
      m.frame();
      expect(m.state().active).toEqual([]);
    }
  });

  it('draws nothing, and makes no Graphics, without an Arcade stage', () => {
    const m = mount({ arcade: false });
    m.frame();
    expect(m.state().active).toEqual([]);
    expect(m.arena.made).toHaveLength(0);
  });

  it("draws nothing on a stage whose element is not the hero's", () => {
    const m = mount({ stage: 1 });
    m.frame();
    expect(m.state().active).toEqual([]);
  });
});

describe('own-element view: age and heal pulse', () => {
  it('counts the age in view ticks from the first frame on the patch', () => {
    const m = mount();
    m.frame(10);
    m.frame(25);
    expect(m.state().active[0]?.age).toBe(15);
  });

  it('restarts the age after the hero leaves the patch and returns', () => {
    const m = mount();
    m.frame(10);
    m.frame(30);
    expect(m.state().active[0]?.age).toBe(20);
    m.heroes[0] = hero({ x: 400 });
    m.frame(31);
    m.heroes[0] = hero();
    m.frame(40);
    expect(m.state().active[0]?.age).toBe(0);
  });

  it('restarts the age after the hero is benched', () => {
    const m = mount();
    m.frame(10);
    m.heroes[0] = hero({ flags: EntityFlag.benched });
    m.frame(20);
    m.heroes[0] = hero();
    m.frame(30);
    expect(m.state().active[0]?.age).toBe(0);
  });

  it("shows the heal pulse when a water hero's HP rises, for HEAL_PULSE_TICKS, then drops it", () => {
    const m = mount();
    m.frame(10);
    expect(m.state().active[0]?.pulse).toBe(false);
    m.heroes[0] = hero({ hp: 60 });
    m.frame(11);
    expect(m.state().active[0]?.pulse).toBe(true);
    m.frame(11 + HEAL_PULSE_TICKS - 1);
    expect(m.state().active[0]?.pulse).toBe(true);
    m.frame(11 + HEAL_PULSE_TICKS);
    expect(m.state().active[0]?.pulse).toBe(false);
  });
});

describe('own-element view: reduced motion', () => {
  it('reports reduced, draws a still glow and no pulse', () => {
    const m = mount({ reduceMotion: true });
    m.frame(10);
    m.heroes[0] = hero({ hp: 60 });
    m.frame(11);
    expect(m.state()).toMatchObject({ reduced: true });
    expect(m.state().active[0]?.pulse).toBe(false);
    expect(m.state().parts).toBeGreaterThan(0);
  });

  for (const [stage, element] of [[1, 'fire'], [2, 'water'], [3, 'earth'], [4, 'air']] as const) {
    it(`draws the same pixels at any age for stage ${String(stage)} (${element}); animated motion does not`, () => {
      const paintedAt = (reduceMotion: boolean, tick: number): string => {
        const m = mount({ stage, element, reduceMotion });
        m.frame(10);
        m.frame(tick);
        return m.arena.made.map((o) => o.calls.join('|')).join('||');
      };
      expect(paintedAt(true, 35)).toBe(paintedAt(true, 10));
      expect(paintedAt(true, 10)).not.toBe('');
      expect(paintedAt(false, 35)).not.toBe(paintedAt(false, 10));
    });
  }

  it('picks up a change of the setting on the next frame', () => {
    const m = mount();
    m.frame();
    expect(m.state().reduced).toBe(false);
    m.prefs.reduceMotion = true;
    m.frame();
    expect(m.state().reduced).toBe(true);
  });
});

describe('own-element view: teardown', () => {
  for (const how of ['shutdown', 'destroy'] as const) {
    it(`leaves no listener, no object and no probe after the scene's ${how}`, () => {
      const m = mount();
      m.frame();
      expect(m.arena.events.count).toBe(3);
      m.arena.events.emit(how);
      expect(m.arena.events.count).toBe(0);
      expect(m.arena.made.every((o) => o.destroyed)).toBe(true);
      expect(ownElementState(m.arena.scene)).toBeUndefined();
    });
  }
  it('a view torn down before any frame holds no listener', () => {
    const m = mount();
    m.arena.events.emit('shutdown');
    expect(m.arena.events.count).toBe(0);
    expect(ownElementState(m.arena.scene)).toBeUndefined();
  });
});

// Moved from tests/e2e/own-element-fx.spec.ts (e2e-trophy-move-status-ring-marks-1223): the probe's team list, the parts count on and
// off the patch, and the reduced-motion age.
describe('own-element view: probe as the e2e read it', () => {
  it('both teams on the patch each show the effect; the foe parked off every patch shows none', () => {
    const m = mount();
    m.heroes.push(hero({ id: 2, team: 1 }));
    m.frame();
    expect(m.state().active.map((a) => a.team).sort()).toEqual([0, 1]);
    m.heroes[1] = hero({ id: 2, team: 1, x: 1, y: 205 });
    m.frame();
    expect(m.state().active.map((a) => ({ team: a.team, kind: a.kind }))).toEqual([{ team: 0, kind: 2 }]);
  });

  it('draws at least 5 parts on the patch, and 0 parts the frame after the hero leaves', () => {
    const m = mount();
    m.frame(10);
    expect(m.state().parts).toBeGreaterThanOrEqual(5);
    expect(m.state().reduced).toBe(false);
    m.heroes[0] = hero({ x: 1, y: 205 });
    m.frame(11);
    expect(m.state().active).toEqual([]);
    expect(m.state().parts).toBe(0);
  });

  it('reduced motion: the age still advances while the drawn parts stay the same', () => {
    const m = mount({ reduceMotion: true });
    m.frame(10);
    const before = m.state();
    m.frame(35);
    expect(m.state().active[0]?.age).toBe((before.active[0]?.age ?? -1) + 25);
    expect(m.state().parts).toBe(before.parts);
  });
});
