import { describe, expect, it } from 'vitest';
import { SimEventKind, type RenderView } from '@core/index';
import { ev, fakeScene } from '../fx/terrain-view-testkit';
import { LOCAL_TWO_KEY } from '../platform/local-side';
import { BANNER_BONE } from './round-cards';
import { RESULT_TICKS } from './round-result';
import { mountResultView } from './round-result-view';

function setup(reduceMotion = false) {
  let tick = 100;
  const hud = fakeScene();
  (hud.scene.scale as unknown as { height: number }).height = 720;
  const view = {
    get tick() { return tick; },
    arcade: () => undefined,
    forEachCharacter: () => undefined,
  } as unknown as RenderView;
  const mounted = mountResultView(hud.scene, view, () => ({ reduceMotion }));
  return { hud, view, ...mounted, setTick: (t: number) => { tick = t; } };
}

/** Records the arguments of every call of `method` on the texts made after this. */
function recordText(hud: ReturnType<typeof fakeScene>, method: string): unknown[] {
  const seen: unknown[] = [];
  const add = hud.scene.add as unknown as { text: (...a: unknown[]) => object };
  const make = add.text.bind(add);
  const wrap = (obj: Record<string, unknown>): object => new Proxy(obj, {
    get: (t, k: string) => {
      const v = t[k];
      if (typeof v !== 'function') return v;
      return (...x: unknown[]) => {
        if (k === method) seen.push(x[0]);
        const r = (v as (...y: unknown[]) => unknown).apply(t, x);
        return r === t ? wrap(t) : r;
      };
    },
  });
  add.text = (...a: unknown[]) => wrap(make(...a) as Record<string, unknown>);
  return seen;
}

describe('round result view', () => {
  it('is hidden with no detail before any result and creates no objects', () => {
    const s = setup();
    expect(s.result.state().visible).toBe(false);
    expect(s.result.state().tone).toBe('');
    expect(s.result.detail()).toBe('');
    expect(s.hud.made).toHaveLength(0);
  });

  it('shows a won card with a tone and a detail after roundEnded', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 })]);
    const st = s.result.state();
    expect(st.visible).toBe(true);
    expect(st.tone).toBe('win');
    expect(st.title.length).toBeGreaterThan(0);
    expect(s.result.detail().length).toBeGreaterThan(0);
    expect(s.hud.made.some((o) => o.kind === 'text' && o.visible)).toBe(true);
  });

  it('local two-player counts what each player did and shows both', () => {
    const hud = fakeScene();
    (hud.scene.scale as unknown as { height: number }).height = 720;
    hud.scene.registry.set(LOCAL_TWO_KEY, true);
    const spacing = recordText(hud, 'setLineSpacing');
    const chars = [{ id: 0, team: 0, hp: 80, maxHp: 100 }, { id: 1, team: 1, hp: 25, maxHp: 100 }];
    const view = {
      tick: 100,
      arcade: () => undefined,
      forEachCharacter: (visit: (c: unknown) => void) => { for (const c of chars) visit(c); },
    } as unknown as RenderView;
    const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: true }));
    result.consume([
      ev(SimEventKind.hitConfirmed, 100, { target: 0, amount: 20, combo: 2 }),
      ev(SimEventKind.hitConfirmed, 100, { target: 1, amount: 75, combo: 3 }),
      ev(SimEventKind.damage, 100, { target: 0, amount: 20 }),
      ev(SimEventKind.damage, 100, { target: 1, amount: 15 }),
      ev(SimEventKind.superStarted, 100, { caster: 1 }),
      ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 }),
    ]);
    expect(result.state().lines).toEqual(['HEALTH LEFT  P1 80%  /  P2 25%', 'DAMAGE DEALT  P1 15  /  P2 20', 'COMBO  P1 3 (1 HIT)  /  P2 2 (1 HIT)', 'SUPERS P1 0 P2 1']);
    // Four lines at the usual spacing end under the action bars: they are set tighter.
    expect(spacing).toEqual([0]);
  });

  it('sets a one-player card with a fourth line tighter too, and the next three-line card back', () => {
    const hud = fakeScene();
    (hud.scene.scale as unknown as { height: number }).height = 720;
    const spacing = recordText(hud, 'setLineSpacing');
    const chars = [{ id: 0, team: 0, hp: 80, maxHp: 100 }, { id: 1, team: 1, hp: 25, maxHp: 100 }];
    const view = {
      tick: 100,
      arcade: () => undefined,
      forEachCharacter: (visit: (c: unknown) => void) => { for (const c of chars) visit(c); },
    } as unknown as RenderView;
    const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: true }));
    result.consume([
      ev(SimEventKind.hitConfirmed, 100, { target: 1, amount: 75, combo: 3 }),
      ev(SimEventKind.superStarted, 100, { caster: 0 }),
      ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 }),
    ]);
    result.state();
    expect(result.state().lines).toHaveLength(4);
    expect(result.state().lines[3]).toBe('SUPERS 1');
    expect(spacing).toEqual([0]);
    result.consume([ev(SimEventKind.roundStarted, 200), ev(SimEventKind.roundEnded, 200, { winner: 0, won0: 2, won1: 0 })]);
    result.state();
    expect(result.state().lines.length).toBeLessThan(4);
    expect(spacing).toEqual([0, 6]);
  });

  it('tells the shared registry while the card is up, so overlapping strips can step aside', () => {
    const s = setup();
    const up = (): unknown => s.hud.scene.registry.get('tte.resultUp');
    s.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 })]);
    s.hud.events.emit('update');
    expect(up()).toBe(true);
    s.setTick(100 + RESULT_TICKS);
    s.hud.events.emit('update');
    expect(up()).toBe(false);
    s.result.consume([ev(SimEventKind.matchEnded, 400, { winner: 0, won0: 2, won1: 0 })]);
    s.setTick(400);
    s.hud.events.emit('update');
    expect(up()).toBe(true);
    s.destroy(); // leaving the match must not keep the next one's strip hidden
    expect(up()).toBe(false);
  });

  it('uses the lose and draw tones for the other winners', () => {
    const lose = setup();
    lose.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 1, won0: 0, won1: 1 })]);
    expect(lose.result.state().tone).toBe('lose');
    const draw = setup();
    draw.result.consume([ev(SimEventKind.roundEnded, 100, { winner: -1, won0: 0, won1: 0 })]);
    expect(draw.result.state().tone).toBe('draw');
  });

  it('colours the draw title with the same bone tone as the other text', () => {
    const hud = fakeScene();
    (hud.scene.scale as unknown as { height: number }).height = 720;
    const colours = recordText(hud, 'setColor');
    const view = { tick: 100, arcade: () => undefined, forEachCharacter: () => undefined } as unknown as RenderView;
    const mounted = mountResultView(hud.scene, view, () => ({ reduceMotion: false }));
    mounted.result.consume([ev(SimEventKind.roundEnded, 100, { winner: -1, won0: 0, won1: 0 })]);
    hud.events.emit('update');
    expect(colours.length).toBeGreaterThan(0);
    expect(new Set(colours).size).toBe(1);
    expect(colours[0]).toBe(BANNER_BONE);
  });

  it('hides again after RESULT_TICKS view ticks', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 })]);
    s.setTick(100 + RESULT_TICKS - 1);
    expect(s.result.state().visible).toBe(true);
    s.setTick(100 + RESULT_TICKS);
    expect(s.result.state().visible).toBe(false);
    expect(s.hud.made.filter((o) => o.kind === 'text').every((o) => !o.visible)).toBe(true);
  });

  it('holds a match card until a new round starts', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.matchEnded, 100, { winner: 0, won0: 2, won1: 0 })]);
    s.setTick(100000);
    expect(s.result.state().visible).toBe(true);
    s.result.consume([ev(SimEventKind.roundStarted, 100000)]);
    expect(s.result.state().visible).toBe(false);
  });

  it('draws the match card at full strength at once: the sim stops with the match, so no later tick would fade it in', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.matchEnded, 100, { winner: 0, won0: 2, won1: 0 })]);
    expect(s.result.state().alpha).toBe(1); // the view tick stays at 100 from here on
  });

  it('fades a round card in over the ticks that follow', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 })]);
    expect(s.result.state().alpha).toBeLessThan(0.5);
    s.setTick(120);
    expect(s.result.state().alpha).toBe(1);
  });

  it('destroy removes the update listener and destroys every object', () => {
    const s = setup();
    s.result.consume([ev(SimEventKind.roundEnded, 100, { winner: 0, won0: 1, won1: 0 })]);
    expect(s.hud.events.count).toBe(1);
    s.destroy();
    expect(s.hud.events.count).toBe(0);
    expect(s.hud.made.length).toBeGreaterThan(0);
    expect(s.hud.made.every((o) => o.destroyed)).toBe(true);
  });
});
