import { describe, it, expect, vi } from 'vitest';
import { EntityFlag } from '@core/index';
import { Emitter, fakeObject, fakeScene, fighter, world, ev, type Fake } from './defence-view-rig';

vi.mock('phaser', () => ({ default: {} }));

type Loose = Fake & Record<string, (...a: unknown[]) => unknown>;
const call = (o: Fake, name: string, ...a: unknown[]): unknown => (o as Loose)[name]?.(...a);

describe('Emitter', () => {
  it('calls on-listeners every emit with the args and counts them', () => {
    const e = new Emitter();
    const got: unknown[][] = [];
    e.on('a', (...x) => { got.push(x); });
    e.emit('a', 1, 2);
    e.emit('a', 3);
    expect(got).toEqual([[1, 2], [3]]);
    expect(e.count).toBe(1);
  });

  it('drops once-listeners after the first emit', () => {
    const e = new Emitter();
    let n = 0;
    e.once('a', () => { n++; });
    e.emit('a');
    e.emit('a');
    expect(n).toBe(1);
    expect(e.count).toBe(0);
  });

  it('off removes only the named listener', () => {
    const e = new Emitter();
    const hits: string[] = [];
    const f = (): void => { hits.push('f'); };
    const g = (): void => { hits.push('g'); };
    e.on('a', f).on('a', g);
    e.off('a', f);
    e.emit('a');
    expect(hits).toEqual(['g']);
    expect(e.count).toBe(1);
  });

  it('ignores events nobody listens to', () => {
    expect(() => { new Emitter().emit('nope'); }).not.toThrow();
  });
});

describe('fakeObject', () => {
  it('records the read-back setters and chains every call', () => {
    const made: Fake[] = [];
    const o = fakeObject('text', made) as Loose;
    expect(call(o, 'setText', 'hi')).toBe(o);
    call(o, 'setVisible', false);
    call(o, 'setAlpha', 0.25);
    call(o, 'setPosition', 3, 4);
    expect(o).toMatchObject({ text: 'hi', visible: false, alpha: 0.25, x: 3, y: 4 });
    expect(made).toHaveLength(1);
  });

  it('logs graphics calls except setDepth, and clear drops earlier calls (keeping only itself)', () => {
    const o = fakeObject('graphics', []) as Loose;
    call(o, 'fillRect'); call(o, 'setDepth', 5); call(o, 'strokeRect');
    expect(o.calls).toEqual(['fillRect', 'strokeRect']);
    call(o, 'clear');
    expect(o.calls).toEqual(['clear']);
  });

  it('does not log calls for non-graphics kinds', () => {
    const o = fakeObject('image', []) as Loose;
    call(o, 'setTint');
    expect(o.calls).toEqual([]);
  });

  it('destroy flips destroyed', () => {
    const o = fakeObject('image', []) as Loose;
    call(o, 'destroy');
    expect(o.destroyed).toBe(true);
  });
});

describe('fakeScene', () => {
  it('registry get/set/remove round-trips', () => {
    const { scene, reg } = fakeScene();
    scene.registry.set('k', 7);
    expect(scene.registry.get('k')).toBe(7);
    expect(reg.get('k')).toBe(7);
    scene.registry.remove('k');
    expect(scene.registry.get('k')).toBeUndefined();
  });

  it('has a camera only when asked and tracks made objects', () => {
    expect((fakeScene().scene as unknown as { cameras?: unknown }).cameras).toBeUndefined();
    const s = fakeScene(true);
    expect((s.scene as unknown as { cameras: { main: { zoom: number } } }).cameras.main.zoom).toBe(1);
    s.scene.add.graphics(); s.scene.add.text(0, 0, ''); s.scene.add.image(0, 0, 'x');
    expect(s.made.map((m) => m.kind)).toEqual(['graphics', 'text', 'image']);
  });
});

describe('fighter and world', () => {
  it('fighter is alive and takes its element from the team', () => {
    expect(fighter(0, 0, 10)).toMatchObject({ id: 0, x: 10, px: 10, element: 'earth' });
    expect(fighter(1, 1, 10).element).toBe('fire');
    expect(fighter(1, 1, 10).flags & EntityFlag.alive).toBeTruthy();
  });

  it('world exposes two fighters on opposite sides and live guard read-outs', () => {
    const w = world();
    const seen: number[] = [];
    w.view.forEachCharacter((c) => seen.push(c.id));
    expect(seen).toEqual([0, 1]);
    expect(w.chars[0]?.x).toBeLessThan(w.chars[1]?.x ?? 0);
    w.guarding[1] = true; w.rooted[0] = true; w.guard[0] = 5;
    const a = w.view.arcade() as NonNullable<ReturnType<typeof w.view.arcade>>;
    expect(a.guarding(1)).toBe(true);
    expect(a.rooted(0)).toBe(true);
    expect(a.guard(0)).toBe(5);
    expect(a.guard(9)).toBe(0);
  });

  it('setTick moves view.tick and fighters.peek resolves only known ids', () => {
    const w = world();
    expect(w.view.tick).toBe(100);
    w.setTick(250);
    expect(w.view.tick).toBe(250);
    expect(w.fighters.peek(0)).toBeDefined();
    expect(w.fighters.peek(5)).toBeUndefined();
  });

  it('ev gives each event a fresh increasing seq and merges the payload', () => {
    const a = ev(1, 10, 0, { x: 4 });
    const b = ev(1, 10, 0);
    expect(a).toMatchObject({ tick: 10, sourceId: 0, kind: 1, x: 4 });
    expect(b.seq).toBe(a.seq + 1);
  });
});
