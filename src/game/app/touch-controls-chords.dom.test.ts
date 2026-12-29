// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBindings } from '../platform/input/bindings';
import { MIN_KEY_HOLD_MS, releaseTouch, touchButton } from './touch-controls';

const events: string[] = [];
const record = (e: Event): void => { events.push(`${e.type}:${(e as KeyboardEvent).code}`); };
window.addEventListener('keydown', record);
window.addEventListener('keyup', record);

afterEach(() => {
  vi.useRealTimers();
  events.length = 0;
  document.body.replaceChildren();
});

function send(b: HTMLElement, type: string, init: KeyboardEventInit): KeyboardEvent {
  const e = new KeyboardEvent(type, { cancelable: true, bubbles: true, ...init });
  b.dispatchEvent(e);
  return e;
}

/** What the window hears from the button's own synthetic keys (they carry a code; the real Enter or Space here does not). */
const game = (): string[] => events.filter((e) => !e.endsWith(':'));

describe('action bar buttons leave chords alone', () => {
  it.each([
    ['Cmd+Enter', { key: 'Enter', metaKey: true }],
    ['Ctrl+Enter', { key: 'Enter', ctrlKey: true }],
    ['Alt+Enter', { key: 'Enter', altKey: true }],
    ['Ctrl+Space', { key: ' ', ctrlKey: true }],
  ])('%s presses no game key and is not blocked', (_name, init) => {
    const b = touchButton('Dash');
    document.body.append(b);
    const down = send(b, 'keydown', init);
    expect(down.defaultPrevented).toBe(false);
    expect(game()).toEqual([]);
    releaseTouch(b);
  });

  it('a key already held is still let go when a modifier is down at its release', () => {
    vi.useFakeTimers();
    const b = touchButton('Dash');
    document.body.append(b);
    const code = String(getBindings().dash[0]);
    send(b, 'keydown', { key: 'Enter' });
    send(b, 'keyup', { key: 'Enter', ctrlKey: true });
    vi.advanceTimersByTime(MIN_KEY_HOLD_MS);
    expect(game()).toEqual([`keydown:${code}`, `keyup:${code}`]);
  });
});
