import { DAMAGE_NUMBERS_KEY, readDamageNumbers, writeDamageNumbers } from '../../game/platform/damage-numbers-setting';
import { el } from '../dom';
import { followStored } from './follow-save';
import { safeLocalStorage } from '../../game/platform/storage/local-save-store';

/** Immediate (device-local, not part of Save) checkbox: show the floating damage numbers in battle. */
export function damageNumbersControl(store: Storage | undefined = safeLocalStorage()): HTMLElement {
  const row = el('label', 'settingsOption');
  row.id = 'damageNumbersOption';
  const input = el('input');
  input.type = 'checkbox';
  input.name = 'damageNumbers';
  input.checked = readDamageNumbers(store);
  input.addEventListener('change', () => {
    writeDamageNumbers(input.checked, store);
  });
  row.append(input, ' Show damage numbers');
  followStored(row, [DAMAGE_NUMBERS_KEY], () => {
    input.checked = readDamageNumbers(store);
  });
  return row;
}
