// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_KEYS_HINT_ID, keysHint } from './arcade-keys-hint';
import { FIGHT_OVER_EVENT, ROUND_OVER_EVENT } from '../platform/battle-window-events';

describe('keysHint', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('renders one line per player, hidden until the banner is over', () => {
    const p = keysHint();
    expect(p.id).toBe(ARCADE_KEYS_HINT_ID);
    const spans = p.querySelectorAll('span');
    expect(spans).toHaveLength(2);
    expect(spans[0]?.textContent).toMatch(/^Player 1: .+ move, /);
    expect(spans[1]?.textContent).toMatch(/^Player 2: .+ move, /);
    expect(p.style.visibility).toBe('hidden');
  });

  it('shows on the fight-over event, ignores later events, and fades after fadeMs', () => {
    const p = keysHint(500);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    expect(p.style.visibility).toBe('');
    vi.advanceTimersByTime(499);
    expect(p.style.opacity).toBe('');
    vi.advanceTimersByTime(1);
    expect(p.style.opacity).toBe('0');
    // The fallback timer was cleared: it must not schedule a second fade.
    p.style.opacity = '1';
    vi.advanceTimersByTime(20000);
    expect(p.style.opacity).toBe('1');
  });

  it('shows by the fallback timer when no banner ever ends, and then drops the listener', () => {
    const p = keysHint(500);
    vi.advanceTimersByTime(29999);
    expect(p.style.visibility).toBe('hidden');
    vi.advanceTimersByTime(1);
    expect(p.style.visibility).toBe('');
    vi.advanceTimersByTime(500);
    expect(p.style.opacity).toBe('0');
    p.style.opacity = '1';
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    vi.advanceTimersByTime(20000);
    expect(p.style.opacity).toBe('1');
  });

  it('leaves for good when a round ends inside its time, so it never covers the result card', () => {
    const shown = keysHint(8000);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    window.dispatchEvent(new Event(ROUND_OVER_EVENT));
    expect(shown.style.visibility).toBe('hidden');
    // A round that ends before the banner is done: neither the banner nor the fallback may show it afterwards.
    const early = keysHint(8000);
    window.dispatchEvent(new Event(ROUND_OVER_EVENT));
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    vi.advanceTimersByTime(30000);
    expect(early.style.visibility).toBe('hidden');
    expect(shown.style.visibility).toBe('hidden');
  });

  it('names a Tag key only where there is a partner for it: none in 1v1, one in 2v2, two in 3v3', () => {
    const lines = (team: number): string[] => [...keysHint(undefined, team).querySelectorAll('span')].map((s) => s.textContent);
    for (const line of lines(1)) expect(line).not.toContain('tag');
    for (const line of lines(2)) {
      expect(line).toMatch(/ tag$/);
      expect(line).not.toContain('tag 2');
    }
    for (const line of lines(3)) expect(line).toMatch(/ tag, .+ tag 2$/);
  });
});
