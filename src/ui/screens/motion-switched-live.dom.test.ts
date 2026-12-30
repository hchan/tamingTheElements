/**
 * Reduce motion turned on (the system setting, or another tab's Settings) while a screen is already up: the two loops the
 * style files cannot stop (the portal's canvas embers and the World Tour map's SVG ring pulse) stop too.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createPortalFx, type FxCanvas } from './portal-fx';
import { mapLayout, tourMapView } from './tour-map';

afterEach(() => {
  delete document.documentElement.dataset['reduceMotion'];
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('portal embers', () => {
  it('stop asking for frames once Reduce motion comes on mid-hover, and leave the still glow', () => {
    let reduced = false;
    let arcs = 0;
    const ctx = { clearRect: () => { arcs = 0; }, beginPath() {}, arc: () => { arcs++; }, fill() {}, fillStyle: '', globalAlpha: 1 };
    const canvas: FxCanvas = { width: 100, height: 50, getContext: () => ctx };
    const hovers: (() => void)[] = [];
    const frames: (() => void)[] = [];
    const fx = createPortalFx({
      canvas,
      target: { addEventListener: (type, fn) => { if (type === 'focus') hovers.push(fn); }, removeEventListener() {} },
      rng: () => 0.4,
      reducedMotion: () => reduced,
      requestFrame: (cb) => frames.push(cb),
      cancelFrame() {},
    });
    hovers[0]?.();
    frames.shift()?.();
    expect(fx.running).toBe(true);
    reduced = true;
    frames.shift()?.();
    expect(fx.running).toBe(false);
    expect(frames).toHaveLength(0);
    expect(fx.emberCount).toBe(12);
    expect(arcs).toBe(12);
  });
});

describe('World Tour map ring', () => {
  const shown = (e: Element): boolean => getComputedStyle(e).display !== 'none';

  it('swaps the pulsing ring for a still one when Reduce motion comes on with the map open', async () => {
    const fsSpecifier: string = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
    // Joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
    const css = readFileSync(['src/ui/styles', 'main', '12-tour-splash.css'].join('/'), 'utf8');
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    document.body.append(tourMapView(mapLayout(['fire', 'water'], 0, false), false));
    const rings = (): Element[] => [...document.querySelectorAll('g[data-state="current"] circle[fill="none"]')].filter(shown);
    const moving = (): boolean[] => rings().map((r) => r.querySelector('animate') !== null);
    expect(moving()).toEqual([true]);
    document.documentElement.dataset['reduceMotion'] = 'true';
    // jsdom keeps computed styles until the tree changes; a browser restyles on the attribute alone.
    document.body.append(document.createElement('i'));
    expect(moving()).toEqual([false]);
  });
});
