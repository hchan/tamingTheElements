import { afterEach, describe, expect, it } from 'vitest';
import { DISPLAY_SCALE, newEmptyState, type SaveV2 } from '@core/menu-index';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { followSavedChoices } from './settings-follow-save';

afterEach(() => { document.body.replaceChildren(); });

const [small, big] = Object.values<number>(DISPLAY_SCALE) as [number, number];

/** The Settings choices as drawn from a save with the first size and both boxes off. */
function page() {
  const form = document.createElement('form');
  for (const value of [small, big]) {
    const radio = document.createElement('input');
    Object.assign(radio, { type: 'radio', name: 'displaySettings', value: String(value), defaultChecked: value === small });
    form.append(radio);
  }
  for (const name of ['reduceMotion', 'highContrast']) {
    const box = document.createElement('input');
    Object.assign(box, { type: 'checkbox', name });
    form.append(box);
  }
  document.body.append(form);
  let saved: SaveV2 = { ...newEmptyState(), displaySettings: small, reduceMotion: false, highContrast: false };
  followSavedChoices(form, () => saved);
  const radio = (v: number) => form.querySelector<HTMLInputElement>(`input[value="${String(v)}"]`) as HTMLInputElement;
  const box = (name: string) => form.querySelector<HTMLInputElement>(`input[name=${name}]`) as HTMLInputElement;
  /** Another tab saves. */
  const otherTab = (change: Partial<SaveV2>, key: string = SAVE_KEY): void => {
    saved = { ...saved, ...change };
    window.dispatchEvent(Object.assign(new Event('storage'), { key }));
  };
  return { radio, box, otherTab };
}

describe('Settings choices follow another tab', () => {
  it('shows what the other tab saved', () => {
    const p = page();
    p.otherTab({ displaySettings: big, reduceMotion: true, highContrast: true });
    expect(p.radio(big).checked).toBe(true);
    expect(p.box('reduceMotion').checked).toBe(true);
    expect(p.box('highContrast').checked).toBe(true);
  });

  it('keeps a box changed here and not saved yet, but follows the other', () => {
    const p = page();
    p.box('reduceMotion').checked = true;
    p.otherTab({ reduceMotion: false, highContrast: true });
    expect(p.box('reduceMotion').checked).toBe(true);
    expect(p.box('highContrast').checked).toBe(true);
  });

  it('keeps a size picked here when the other tab saves', () => {
    const p = page();
    p.radio(big).checked = true;
    p.otherTab({ displaySettings: small });
    expect(p.radio(big).checked).toBe(true);
    expect(p.radio(small).defaultChecked).toBe(true);
  });

  it('ignores writes of other records', () => {
    const p = page();
    p.otherTab({ highContrast: true }, 'something-else');
    expect(p.box('highContrast').checked).toBe(false);
  });
});
