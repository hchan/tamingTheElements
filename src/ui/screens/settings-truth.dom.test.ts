// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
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
