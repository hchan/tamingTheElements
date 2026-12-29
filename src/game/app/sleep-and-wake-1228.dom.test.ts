// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pauseOnBlur } from '../scenes/arena-pause';
import { bonusStagePause } from './bonus-stage-pause';
import { click, rig, shown } from './online-quick-kit';
import { resetRestMemory } from './online-quick-model';

/** A sleep sends no event at all: the wall clock jumps, and the timers carry on from where they were. */
function sleep(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
  vi.advanceTimersByTime(1000);
}

beforeEach(() => {
  resetRestMemory();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('a fight and a sleep', () => {
  const fight = () => {
    let paused = false;
    let toggles = 0;
    const dialog = { get isOpen() { return paused; } };
    const off = pauseOnBlur(new EventTarget(), { isPausedFor: () => paused }, dialog, () => { toggles++; paused = !paused; }, () => true);
    return { toggles: () => toggles, off };
  };

  it('opens the pause menu on waking, once', () => {
    vi.useFakeTimers();
    const f = fight();
    vi.advanceTimersByTime(60_000);
    expect(f.toggles()).toBe(0);
    sleep(3_600_000);
    expect(f.toggles()).toBe(1);
    sleep(3_600_000);
    expect(f.toggles()).toBe(1); // already paused: a second toggle would resume it
    f.off();
  });

  it('leaves a short stall alone, and stops watching when the fight goes', () => {
    vi.useFakeTimers();
    const f = fight();
    sleep(3000);
    expect(f.toggles()).toBe(0);
    f.off();
    expect(vi.getTimerCount()).toBe(0);
    sleep(3_600_000);
    expect(f.toggles()).toBe(0);
  });
});

describe('the Bonus Stage and a sleep', () => {
  it('is paused on waking', () => {
    vi.useFakeTimers();
    const p = bonusStagePause(() => undefined);
    vi.advanceTimersByTime(5000);
    expect(p.paused).toBe(false);
    sleep(3_600_000);
    expect(p.paused).toBe(true);
    p.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the resting Online screen and a sleep', () => {
  it('offers Find again soon after waking past the end of the rest, and not before', async () => {
    const r = rig();
    r.h.svc.httpStatus = 503;
    r.h.svc.httpRetry = 7200;
    const n = r.mount();
    click(n, 'quickFind');
    await r.h.flush();
    expect(shown(n, 'quickFind')).toBe(false);
    r.sleep(3_600_000); // one hour of the two
    await r.h.step(60_000);
    expect(shown(n, 'quickFind')).toBe(false);
    r.sleep(3_600_000);
    await r.h.step(60_000);
    expect(shown(n, 'quickFind')).toBe(true);
    r.unmounts.forEach((u) => { u(); });
  });
});
