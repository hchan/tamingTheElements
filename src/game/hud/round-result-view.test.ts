import { describe, expect, it } from 'vitest';
import { SimEventKind, type RenderView } from '@core/index';
import { ev, fakeScene } from '../fx/terrain-view-testkit';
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
    const colours: string[] = [];
    const add = hud.scene.add as unknown as { text: (...a: unknown[]) => object };
    const make = add.text.bind(add);
    const wrap = (obj: Record<string, unknown>): object => new Proxy(obj, {
      get: (t, k: string) => {
        const v = t[k];
        if (typeof v !== 'function') return v;
        return (...x: unknown[]) => {
          if (k === 'setColor') colours.push(x[0] as string);
          const r = (v as (...y: unknown[]) => unknown).apply(t, x);
          return r === t ? wrap(t) : r;
        };
      },
    });
    add.text = (...a: unknown[]) => wrap(make(...a) as Record<string, unknown>);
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
