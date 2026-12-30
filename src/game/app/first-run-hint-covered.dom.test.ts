// @vitest-environment happy-dom
/** "The graphics stopped." (boot/game-guard) covers the first-run card: a press there must not take it away unseen. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstRunHint, firstRunSeen } from './first-run-hint';
import { memory } from './first-run-hint-kit';

let down: number[] = [];
let frames: FrameRequestCallback[] = [];
const pad = (): object => ({
  index: 0,
  connected: true,
  axes: [0, 0],
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});
const frame = (): void => { for (const f of frames.splice(0)) f(0); };
function cover(): HTMLElement {
  const notice = document.createElement('div');
  notice.dataset['padCover'] = '';
  document.body.append(notice);
  return notice;
}

describe('the first-run card under the graphics notice', () => {
  beforeEach(() => {
    down = [];
    frames = [];
    vi.useFakeTimers();
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] });
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it.each([
    ['a key', (): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' })); }],
    ['a click', (): void => { window.dispatchEvent(new Event('pointerdown')); }],
    ['a pad button', (): void => { down = [0]; frame(); }],
  ])('stays, unseen, at %s on the notice and goes at the next one', (_name, press) => {
    const store = memory();
    const card = firstRunHint(store, 60_000);
    document.body.append(card as HTMLElement);
    frame();
    const notice = cover();
    press();
    expect(firstRunSeen(store)).toBe(false);
    expect(card?.classList.contains('firstRunFade')).toBe(false);
    notice.remove();
    down = [];
    frame();
    press();
    expect(firstRunSeen(store)).toBe(true);
  });

  it('does not time out under the notice, and gets its whole reading time after it', () => {
    const store = memory();
    const card = firstRunHint(store, 1000);
    document.body.append(card as HTMLElement);
    vi.advanceTimersByTime(900);
    const notice = cover();
    vi.advanceTimersByTime(5000);
    expect(firstRunSeen(store)).toBe(false);
    notice.remove();
    vi.advanceTimersByTime(900);
    expect(firstRunSeen(store)).toBe(false);
    vi.advanceTimersByTime(300);
    expect(firstRunSeen(store)).toBe(true);
  });
});
