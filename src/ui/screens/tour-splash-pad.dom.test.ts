// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tourSplashView } from './tour';
import { SPLASH_SKIP, SPLASH_SKIP_PAD } from './tour-splash-pad';

let frames: FrameRequestCallback[] = [];
let pads: unknown[] = [];
const getGamepads = vi.fn((): unknown[] => pads);

const frame = (): void => {
  const due = frames;
  frames = [];
  for (const f of due) f(0);
};
const pad = (a: boolean): void => {
  pads = [{ index: 0, id: 'fake', connected: true, mapping: 'standard', axes: [0, 0], buttons: [{ pressed: a }] }];
};

beforeEach(() => {
  frames = [];
  pads = [];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: getGamepads });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'getGamepads');
  document.body.replaceChildren();
});

function splash(): { page: HTMLElement; clicks: () => number; hint: () => string } {
  const side = { who: 'You', name: 'Fiara (fire)', element: 'fire' };
  const page = tourSplashView('Stage 1 of 9', side, { ...side, who: 'Opponent' }, () => document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  const onClick = vi.fn();
  page.addEventListener('click', onClick);
  document.body.append(page);
  return { page, clicks: () => onClick.mock.calls.length, hint: () => page.lastElementChild?.textContent ?? '' };
}

describe('the versus splash with a gamepad', () => {
  it('names A only while a pad is connected', () => {
    const s = splash();
    frame();
    expect(s.hint()).toBe(SPLASH_SKIP);
    pad(false);
    frame();
    expect(s.hint()).toBe(SPLASH_SKIP_PAD);
    expect(s.hint()).toBe('Press A, Enter, Space or tap to skip.');
    pads = [null];
    frame();
    expect(s.hint()).toBe(SPLASH_SKIP);
  });

  it('A, pressed and let go, skips once', () => {
    const s = splash();
    pad(false);
    frame();
    pad(true);
    frame();
    frame();
    expect(s.clicks()).toBe(0);
    pad(false);
    frame();
    frame();
    expect(s.clicks()).toBe(1);
  });

  it('A already held when the splash opens does not skip; a fresh press does', () => {
    const s = splash();
    pad(true);
    frame();
    pad(false);
    frame();
    expect(s.clicks()).toBe(0);
    pad(true);
    frame();
    pad(false);
    frame();
    expect(s.clicks()).toBe(1);
  });

  it('stops reading the pad once the splash has gone', () => {
    const s = splash();
    frame();
    s.page.remove();
    frame();
    expect(frames).toHaveLength(0);
  });

  it('a pad pulled out while A is held does not skip with a second one listed; a press on that one does', () => {
    const two = (first: boolean | null, second: boolean): void => {
      const one = (index: number, a: boolean) => ({ index, connected: true, axes: [0, 0], buttons: [{ pressed: a }] });
      pads = [first === null ? null : one(0, first), one(1, second)];
    };
    const s = splash();
    two(false, false);
    frame();
    two(true, false);
    frame();
    two(null, false);
    frame();
    frame();
    expect(s.clicks()).toBe(0);
    two(null, true);
    frame();
    two(null, false);
    frame();
    expect(s.clicks()).toBe(1);
  });

  it('keeps the plain words when the browser refuses the pad read', () => {
    getGamepads.mockImplementation(() => {
      throw new Error('policy');
    });
    const s = splash();
    expect(() => { frame(); }).not.toThrow();
    expect(s.hint()).toBe(SPLASH_SKIP);
    getGamepads.mockImplementation(() => pads);
  });
});
