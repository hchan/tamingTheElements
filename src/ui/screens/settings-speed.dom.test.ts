// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { GAME_SPEEDS, GAME_SPEED_KEY } from '../../game/platform/game-speed-setting';
import { gameSpeedControls } from './settings-speed';

const memStore = (init: Record<string, string> = {}): Storage => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as Storage;
};
const radios = (root: HTMLElement): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];

describe('gameSpeedControls', () => {
  it('renders one radio per speed, defaulting to normal', () => {
    const root = gameSpeedControls(memStore());
    expect(radios(root).map((r) => r.value)).toEqual(GAME_SPEEDS.map((s) => s.id));
    expect(radios(root).filter((r) => r.checked).map((r) => r.value)).toEqual(['normal']);
    expect(root.id).toBe('gameSpeedGroup');
  });
  it('checks the stored speed', () => {
    const root = gameSpeedControls(memStore({ [GAME_SPEED_KEY]: 'turbo' }));
    expect(radios(root).find((r) => r.checked)?.value).toBe('turbo');
  });
  it('persists a change immediately', () => {
    const store = memStore();
    const root = gameSpeedControls(store);
    const fast = radios(root).find((r) => r.value === 'fast');
    if (!fast) throw new Error('no fast radio');
    fast.checked = true;
    fast.dispatchEvent(new Event('change'));
    expect(store.getItem(GAME_SPEED_KEY)).toBe('fast');
  });
  it('describes the fieldset with the online-speed hint', () => {
    const root = gameSpeedControls(memStore());
    document.body.append(root);
    const id = root.getAttribute('aria-describedby');
    expect(id).toBe(`${root.id}-hint`);
    expect(document.getElementById(id ?? '')?.textContent).toContain('Online matches and replays always use Normal');
    root.remove();
  });
});
