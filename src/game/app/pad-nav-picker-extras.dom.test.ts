import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arcadePickView } from '@ui/screens/arcade-versus';
import { LEVELS, RACES } from '@ui/screens/arcade-versus-kit';
import { startRouter } from '@ui/router';

/** A player with only a gamepad, on the Versus picker: the controls beside the hero grid (Details, the assist chip). */
const A = 0;
const RB = 5;

let down: number[] = [];
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  window.location.hash = '';
});
afterEach(() => {
  stop?.();
  stop = undefined;
  vi.useRealTimers();
  document.body.replaceChildren();
});

const press = (button: number): void => {
  down = [button];
  vi.advanceTimersByTime(50);
  down = [];
  vi.advanceTimersByTime(50);
};
function picker(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  stop = startRouter(container);
  const view = arcadePickView({ races: RACES, levels: LEVELS, current: { size: '1', player: 'fiara', enemy: 'treenoc', level: '1' }, onStart: () => undefined });
  container.replaceChildren(view);
  const size = view.querySelector<HTMLSelectElement>('select[name="size"]');
  if (!size) throw new Error('no team size');
  size.value = '3';
  size.dispatchEvent(new Event('change', { bubbles: true }));
  // A first pick: the hero panel (and its Details) waits for one.
  view.querySelector<HTMLElement>('.heroTile')?.click();
  vi.advanceTimersByTime(600);
  return view;
}
const active = (): HTMLElement => document.activeElement as HTMLElement;
function rbTo(selector: string): HTMLElement {
  for (let i = 0; i < 40; i++) {
    press(RB);
    if (active().matches(selector)) return active();
  }
  throw new Error(`RB never reached ${selector}`);
}

describe('pad only: the hero picker', () => {
  it('reaches Details and opens it with A', () => {
    picker();
    const summary = rbTo('.heroDetails > summary');
    press(A);
    expect((summary.parentElement as HTMLDetailsElement).open).toBe(true);
  });

  it('reaches an assist chip and changes the assist with A, leaving the team as it was', () => {
    const view = picker();
    const chip = rbTo('.tsAssistPick');
    const before = chip.textContent;
    const rows = (): string[] => [...view.querySelectorAll('.tsRow')].map((r) => r.textContent);
    const team = rows();
    press(A);
    expect(chip.textContent).not.toBe(before);
    expect(rows()).toEqual(team);
  });
});
