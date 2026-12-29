// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readMuted } from '../../game/platform/mute-choice';
import { SFX_MUTE_KEY } from '../../game/platform/mute-key';
import { fakeStore, useSettingsHarness } from './settings-kit';

// What the Settings page says must match what it does (ideas/done/settings-leftovers-1224.md).

const h = useSettingsHarness();
const text = (sel: string): string => h.root.querySelector(sel)?.textContent ?? '';

describe('Settings says what it does', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('offers no garrison unlock (no menu leads to a garrison) and keeps the Cheats button', async () => {
    await h.mountWith(fakeStore());
    expect(h.root.textContent).not.toMatch(/garrison/i);
    expect(h.root.querySelector('#unlockGarrison')).toBeNull();
    expect(h.root.querySelector('#settingsAdvanced #cheatsMenu')).not.toBeNull();
  });

  it('shows the mute shortcut with the sound controls', async () => {
    await h.mountWith(fakeStore());
    expect(text('#settingsAudio')).toContain('Ctrl-M');
  });

  it('says plainly beside the sliders that sound is muted, and unmutes there at once', async () => {
    localStorage.setItem(SFX_MUTE_KEY, '1');
    await h.mountWith(fakeStore());
    expect(text('#settingsAudio')).toContain('Sound is muted');
    const sliders = [...h.root.querySelectorAll<HTMLInputElement>('#settingsAudio input[type=range]')];
    for (const slider of sliders) expect(text(`#${slider.getAttribute('aria-describedby') ?? 'none'}`)).toContain('muted');
    const button = h.root.querySelector<HTMLButtonElement>('#settingsAudio button');
    expect([button?.textContent, button?.type]).toEqual(['Unmute sound', 'button']);
    button?.focus();
    button?.click();
    expect(readMuted(localStorage)).toBe(false);
    expect(h.root.querySelector('#settingsAudio button')).toBeNull();
    expect(document.activeElement).toBe(sliders[0]);
    expect(sliders.every((s) => !s.hasAttribute('aria-describedby'))).toBe(true);
    await vi.waitFor(() => { expect(text('#settingsAudio [role=status]')).toBe('Sound is on.'); });
  });

  it('says nothing about muting, and offers no button, while sound is on', async () => {
    await h.mountWith(fakeStore());
    expect(text('#settingsAudio')).not.toContain('Sound is muted');
    expect(h.root.querySelector('#settingsAudio button')).toBeNull();
    expect(h.root.querySelector('#settingsAudio input[aria-describedby]')).toBeNull();
  });

  it('says which choices wait for Save and that the rest change at once', async () => {
    await h.mountWith(fakeStore());
    expect(text('p.settingsIntro')).toBe(
      'Sound, controls and display. Size and Accessibility choices need Save; everything else changes at once.',
    );
  });

  it('names the on-screen buttons among the choices that wait for Save on a touch screen', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener: () => undefined }));
    await h.mountWith(fakeStore());
    expect(text('p.settingsIntro')).toContain('Size, Accessibility and On-screen buttons choices need Save');
  });

  it('lists what Export save leaves on this device', async () => {
    await h.mountWith(fakeStore());
    const note = text('.settingsTransfer .settingsNote');
    for (const thing of ['World Tour', 'best scores', 'volume', 'game speed', 'damage numbers', 'playtest recording', 'gamepad buttons', 'deadzone']) {
      expect(note.toLowerCase(), thing).toContain(thing.toLowerCase());
    }
    expect(note).toContain('stay on this device');
  });
});
