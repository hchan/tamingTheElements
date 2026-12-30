/** The Settings choices that wait for Save follow one saved in another tab, unless changed here and not saved yet. */
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE, type SaveV2 } from '@core/menu-index';
import { readOsPrefs, resolvePrefs, savedPrefs } from '../../game/platform/a11y/prefs';
import { SAVE_KEY } from '../../game/platform/storage/save-store';
import { followStored } from './follow-save';

/** Each radio's and box's default is what is saved, so Save can tell what the player changed. */
function show(form: HTMLElement, save: SaveV2): void {
  const radios = [...form.querySelectorAll<HTMLInputElement>('input[name=displaySettings]')];
  const size = Object.values<number>(DISPLAY_SCALE).includes(save.displaySettings) ? save.displaySettings : DEFAULT_DISPLAY_SCALE;
  const picked = radios.find((r) => r.checked);
  const mine = picked && !picked.defaultChecked ? picked : undefined;
  for (const r of radios) r.defaultChecked = Number(r.value) === size;
  const checked = mine ?? radios.find((r) => r.defaultChecked);
  if (checked) checked.checked = true;
  const prefs = resolvePrefs(savedPrefs(save), readOsPrefs());
  for (const name of ['reduceMotion', 'highContrast'] as const) {
    const box = form.querySelector<HTMLInputElement>(`input[name=${name}]`);
    if (!box) continue;
    const untouched = box.checked === box.defaultChecked;
    box.defaultChecked = prefs[name];
    if (untouched) box.checked = prefs[name];
  }
}

export function followSavedChoices(form: HTMLElement, read: () => SaveV2): void {
  followStored(form, [SAVE_KEY], () => {
    show(form, read());
  });
}
