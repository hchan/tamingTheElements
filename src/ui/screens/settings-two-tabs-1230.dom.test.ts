import { describe, expect, it } from 'vitest';
import { DISPLAY_SCALE, newEmptyState } from '@core/menu-index';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { SFX_MUTE_KEY } from '../../game/platform/mute-key';
import { VOLUME_KEY } from '../../game/platform/volume-setting';
import { GAME_SPEED_KEY } from '../../game/platform/game-speed-setting';
import { DAMAGE_NUMBERS_KEY } from '../../game/platform/damage-numbers-setting';
import { fakeStore, flush, useSettingsHarness } from './settings-kit';

const h = useSettingsHarness();

/** A write by a second tab: the value lands in the shared storage and this tab gets the `storage` event. */
function otherTab(key: string, value: string): void {
  localStorage.setItem(key, value);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: value }));
}

const input = (selector: string): HTMLInputElement => h.root.querySelector<HTMLInputElement>(selector) as HTMLInputElement;
const unmute = (): HTMLButtonElement | undefined => [...h.root.querySelectorAll('button')].find((b) => b.textContent === 'Unmute sound');
/** A size a new save does not have (new players start at Largest). */
const SMALL = DISPLAY_SCALE.Smallest;
const savedWith = (over: object): string => JSON.stringify({ ...newEmptyState(), ...over });

describe('Settings left open while a second tab changes a device setting', () => {
  it('shows the other tab game speed, damage numbers, volume and playtest recording', async () => {
    await h.mountWith(fakeStore());
    otherTab(GAME_SPEED_KEY, 'turbo');
    otherTab(DAMAGE_NUMBERS_KEY, 'off');
    otherTab(VOLUME_KEY, JSON.stringify({ music: 0.25, sfx: 0.5 }));
    otherTab('tte.recordPlaytests', '1');
    expect(h.checked('gameSpeed')).toBe('turbo');
    expect(input('input[name=damageNumbers]').checked).toBe(false);
    expect([input('#volume-music').value, input('#volume-sfx').value]).toEqual(['25', '50']);
    expect(input('#volume-music').getAttribute('aria-valuetext')).toBe('25 percent');
    expect(input('#recordPlaytests').checked).toBe(true);
  });

  it('adds and removes the muted notice, keeping the keyboard on the page', async () => {
    await h.mountWith(fakeStore());
    expect(unmute()).toBeUndefined();
    otherTab(SFX_MUTE_KEY, '1');
    expect(h.root.textContent).toContain('Sound is muted.');
    expect(input('#volume-sfx').getAttribute('aria-describedby')).toBe('soundMuted');
    unmute()?.focus();
    otherTab(SFX_MUTE_KEY, '0');
    expect(unmute()).toBeUndefined();
    expect(h.root.textContent).not.toContain('Sound is muted.');
    expect(document.activeElement).toBe(input('#volume-music'));
  });

  it('shows a Size, Reduce motion and High contrast saved there, and Save then keeps them', async () => {
    const theirs = { displaySettings: SMALL, reduceMotion: true, highContrast: true };
    const store = fakeStore();
    await h.mountWith(store);
    store.loadResult = { ok: true, value: { ...newEmptyState(), ...theirs } };
    otherTab(SAVE_KEY, savedWith(theirs));
    expect(h.checked('displaySettings')).toBe(String(SMALL));
    expect(input('input[name=reduceMotion]').checked).toBe(true);
    expect(input('input[name=highContrast]').checked).toBe(true);
    await h.submit();
    await flush();
    expect(store.saved.at(-1)?.displaySettings).toBe(SMALL);
  });

  it('keeps a choice made here but not yet saved, and saves it over theirs', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    const mine = h.radios('displaySettings').find((r) => !r.checked && Number(r.value) !== SMALL) as HTMLInputElement;
    mine.checked = true;
    store.loadResult = { ok: true, value: { ...newEmptyState(), displaySettings: SMALL } };
    otherTab(SAVE_KEY, savedWith({ displaySettings: SMALL }));
    expect(h.checked('displaySettings')).toBe(mine.value);
    await h.submit();
    expect(store.saved.at(-1)?.displaySettings).toBe(Number(mine.value));
  });

  it('can go back to the first size after the other tab changed it', async () => {
    const store = fakeStore();
    await h.mountWith(store);
    const first = h.checked('displaySettings');
    store.loadResult = { ok: true, value: { ...newEmptyState(), displaySettings: SMALL } };
    otherTab(SAVE_KEY, savedWith({ displaySettings: SMALL }));
    (h.radios('displaySettings').find((r) => r.value === first) as HTMLInputElement).checked = true;
    await h.submit();
    expect(store.saved.at(-1)?.displaySettings).toBe(Number(first));
  });
});
