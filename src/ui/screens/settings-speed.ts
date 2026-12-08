import { GAME_SPEEDS, readGameSpeed, writeGameSpeed } from '../../game/platform/game-speed-setting';
import { el } from '../dom';
import { safeLocalStorage } from '../../game/platform/storage/local-save-store';

/** Immediate (device-local, not part of Save) game speed radios; the next battle uses the choice. */
export function gameSpeedControls(store: Storage | undefined = safeStorage()): HTMLElement {
  const set = el('fieldset', 'settingsGroup');
  set.id = 'gameSpeedGroup';
  set.append(el('legend', 'heading', 'Game speed'));
  const current = readGameSpeed(store);
  for (const s of GAME_SPEEDS) {
    const row = el('label', 'settingsOption');
    const input = el('input');
    input.type = 'radio';
    input.name = 'gameSpeed';
    input.value = s.id;
    input.checked = s.id === current;
    input.addEventListener('change', () => {
      if (input.checked) writeGameSpeed(s.id, store);
    });
    row.append(input, ` ${s.label}`);
    set.append(row);
  }
  const hint = el('div', 'info', 'Faster battles for solo play. Online matches always use Normal.');
  hint.id = `${set.id}-hint`;
  set.setAttribute('aria-describedby', hint.id);
  set.append(hint);
  return set;
}

function safeStorage(): Storage | undefined {
  return safeLocalStorage();
}
