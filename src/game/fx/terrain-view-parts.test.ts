import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind } from '@core/index';
import { MAX_SPARKS, SPARK_TICKS, SWAP_FLOOR } from './terrain-fx';
import { HUD_AVOID_KEY } from '../hud/arcade-hud';
import { terrainState } from './terrain-view';
import { ev, mount } from './terrain-view-testkit';

describe('terrain view (fake scenes)', () => {
  it('re-sizes the floor words and the badge when the window changes (hud-text-after-resize-1229)', () => {
    const m = mount();
    const sizes = (): number[] => [...new Set([...m.arena.made, ...m.hud.made].flatMap((o) => (typeof o.fontPx === 'number' ? [o.fontPx] : [])))];
    const window = m.hud.scene.scale.displaySize;
    m.frame();
    const wide = sizes();
    window.width = 640;
    m.frame();
    expect(Math.min(...sizes())).toBeGreaterThan(Math.min(...wide));
    window.width = 1280;
    m.frame();
    expect(sizes()).toEqual(wide);
  });

  it('draws a distinct pattern per stage: flames, waves, bricks, swirls', () => {
    const calls: Record<number, string[]> = {};
    for (const stage of [1, 2, 3, 4]) {
      const m = mount({ stage, element: 'void' });
      m.frame();
      calls[stage] = [...new Set(m.arena.made.filter((o) => o.kind === 'graphics')[1]?.calls)].sort();
      expect(m.state().labels[0]).toBe(['FIRE x2', 'WATER +HP', 'ROCK', 'AIR x2'][stage - 1]);
      expect(m.state().badge).toBe(''); // a void hero gets nothing
    }
    expect(calls[1]).toContain('strokePoints'); // scorch cracks
    expect(calls[1]).not.toContain('strokeEllipse');
    expect(calls[2]).toContain('strokeEllipse'); // ripples
    expect(calls[2]).not.toContain('strokePoints');
    expect(calls[3]).toContain('lineBetween'); // facet edges and crystal glints of the rock props
    expect(calls[3]).toContain('fillPoints'); // crystal faces
    expect(calls[4]).toContain('strokePath'); // the swirl rune
    expect(calls[3]).not.toContain('strokePath'); // props are polygons and lines, not paths
  });

  it('the badge needs the stage element and the hero centre inside a patch; it follows the hero', () => {
    const m = mount({ x: 400, y: 100 });
    m.frame();
    expect(m.state().badge).toBe('');
    m.hero.x = 120 - 40;
    m.hero.y = 340 - 40;
    m.frame();
    expect(m.state().badge).toBe('FIRE x2');
    m.hero.element = 'water';
    m.frame();
    expect(m.state().badge).toBe('');
    m.hero.flags = EntityFlag.benched;
    m.hero.element = 'fire';
    m.frame();
    expect(m.state().badge).toBe('');
  });

  it('draws particles from a pool; reduced motion draws none and keeps patterns, words, badge and a steady glow', () => {
    const m = mount();
    m.frame();
    expect(m.state().particles).toBe(8);
    const before = m.arena.made.length + m.hud.made.length;
    for (let t = 101; t < 140; t++) {
      m.feed(t);
      m.frame();
    }
    expect(m.arena.made.length + m.hud.made.length).toBe(before); // nothing allocated per frame
    const r = mount({ reduceMotion: true });
    r.frame();
    expect(r.state()).toMatchObject({ particles: 0, labels: ['FIRE x2', 'FIRE x2'], badge: 'FIRE x2', glow: 1 });
  });

  it('a pending swap fades the old patches and fades the next backdrop in; the landing fades the new layout in', () => {
    const m = mount();
    m.frame();
    m.feed(101, [ev(SimEventKind.terrainSwap, 101, { stage: 2, ticks: 30 })]);
    m.arcade.swapLeft = 15;
    m.arcade.swapTo = 2;
    m.frame();
    expect(m.state().alpha).toBeCloseTo(1 - (1 - SWAP_FLOOR) / 2);
    expect(m.state().nextBackdrop).toBe(0.5);
    expect(m.lines.at(-1)?.text).toBe('The stage will turn to water.');
    // Lands: a new stage and layout.
    m.arcade.swapLeft = 0;
    m.arcade.stage = 2;
    m.arcade.patches[0] = 300;
    m.feed(131, [ev(SimEventKind.terrainChanged, 131, { stage: 2, count: 2 })]);
    m.frame();
    expect(m.state()).toMatchObject({ stage: 2, backdrop: 'water', nextBackdrop: 0 });
    expect(m.state().alpha).toBeCloseTo(SWAP_FLOOR, 1);
    expect(m.lines.at(-1)?.text).toBe('The stage turns to water.');
    m.feed(161);
    m.frame(0);
    expect(m.state().alpha).toBe(1);
    expect(m.state().rects[0]).toBe(300);
    // Reduced motion: held at half during the telegraph, no backdrop crossfade.
    const r = mount({ reduceMotion: true });
    r.arcade.swapLeft = 10;
    r.arcade.swapTo = 3;
    r.frame();
    expect(r.state()).toMatchObject({ alpha: 0.5, nextBackdrop: 0 });
  });

  it('earth rocks draw as props with no on-canvas text, but the labels stay in the state', () => {
    const m = mount({ stage: 3, element: 'void' });
    m.frame();
    expect(m.state().labels).toEqual(['ROCK', 'ROCK']);
    expect(m.arena.made.filter((o) => o.kind === 'text').every((o) => !o.visible)).toBe(true);
  });

  it('a blocked shot sparks (static with reduced motion) for SPARK_TICKS and says "Rock blocks the shot."', () => {
    for (const reduceMotion of [false, true]) {
      const m = mount({ stage: 3, reduceMotion });
      m.feed(110, [ev(SimEventKind.projectileBlocked, 110, { x: 300, y: 300 })]);
      m.frame();
      expect(m.state().sparks).toBe(1);
      expect(m.lines.at(-1)?.text).toBe('Rock blocks the shot.');
      m.feed(110 + SPARK_TICKS + 1);
      m.frame(0);
      expect(m.state().sparks).toBe(0);
    }
    // The ring of spark slots overwrites the oldest.
    const m = mount({ stage: 3 });
    for (let i = 0; i < MAX_SPARKS + 3; i++) m.feed(110, [ev(SimEventKind.projectileBlocked, 110, { x: i, y: i })]);
    m.frame();
    expect(m.state().sparks).toBe(MAX_SPARKS);
  });

  it('a rock-covered Fire Bomb blast sparks once and says "Rock blocks the shot."', () => {
    const m = mount({ stage: 3 });
    m.feed(110, [ev(SimEventKind.blastBlocked, 110, { x: 300, y: 300 })]);
    m.frame();
    expect(m.state().sparks).toBe(1);
    expect(m.lines.at(-1)?.text).toBe('Rock blocks the shot.');
  });

  it('a water heal pulses the badge; a stage swap landing on a new layout and a same-stage redraw both keep it up', () => {
    const m = mount({ stage: 2, element: 'water' });
    m.frame();
    expect(m.state().badge).toBe('HEAL');
    m.feed(105, [ev(SimEventKind.patchHeal, 105, { amount: 1 })]);
    m.frame();
    const badge = m.hud.made.find((o) => o.kind === 'text');
    expect(badge?.scale).toBeGreaterThan(1);
    m.feed(140, [ev(SimEventKind.patchEntered, 140, { team: 0, stage: 2 }), ev(SimEventKind.patchLeft, 140, { team: 1, stage: 2 })]);
    m.feed(141, [ev(SimEventKind.terrainChanged, 141, { stage: 2, count: 2 })]);
    m.frame(0);
    expect(m.state().alpha).toBe(1);
  });

  it('publishes the badge plate in slot 0 of HUD_AVOID_KEY (with the heal-pulse growth), empty when hidden and after shutdown', () => {
    const m = mount();
    const slot0 = (): readonly unknown[] => (m.hud.scene.registry.get(HUD_AVOID_KEY) as unknown[][] | undefined)?.[0] ?? [];
    m.frame();
    // Fake text is 100 x 30 wide; plate at BADGE_X-8, BADGE_Y-4.
    const r = slot0()[0] as { x: number; y: number; w: number; h: number };
    expect(r.x).toBe(8);
    expect(r.y).toBe(202);
    expect(r.w).toBeGreaterThan(100);
    expect(r.h).toBeGreaterThan(30);
    m.arena.events.emit('shutdown');
    expect(slot0()).toEqual([]);
    const h = mount({ element: 'void' });
    h.frame();
    expect((h.hud.scene.registry.get(HUD_AVOID_KEY) as unknown[][] | undefined)?.[0] ?? []).toEqual([]);
  });

  it('reports the noise backdrop in the probe state', () => {
    const m = mount();
    m.frame();
    const n = m.state().noise;
    expect(n).toBeTypeOf('object');
    expect(typeof n.made).toBe('boolean');
    expect(typeof n.visible).toBe('boolean');
    expect(typeof n.alpha).toBe('number');
  });

  it('waits for the Hud, skips a missing backdrop texture, and tears everything down with no listeners left', () => {
    const m = mount();
    m.hud.setActive(false);
    m.frame();
    expect(terrainState(m.arena.scene)?.stage).toBe(0); // nothing drawn before the Hud runs
    m.hud.setActive(true);
    m.arena.scene.textures.exists = () => false;
    m.frame();
    expect(m.state().backdrop).toBe('');
    expect(m.arena.events.count).toBeGreaterThan(0);
    m.arena.events.emit('shutdown');
    expect(terrainState(m.arena.scene)).toBeUndefined();
    expect(m.arena.events.count).toBe(0);
    expect(m.hud.events.count).toBe(0);
    expect([...m.arena.made, ...m.hud.made].every((o) => o.destroyed)).toBe(true);
    // Teardown through the Hud, and a destroy event, work too.
    const n = mount();
    n.frame();
    n.hud.events.emit('destroy');
    expect(n.arena.events.count).toBe(0);
  });

  it('refreshes the motion pref once a second', () => {
    const m = mount();
    m.frame();
    m.prefs.reduceMotion = true;
    m.feed(150);
    m.frame();
    expect(m.state().particles).toBe(0);
  });
});
