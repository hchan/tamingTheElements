// Small name field for a settings-style panel; the lobby mounts it. Saves on change when the name passes the check.
import { el } from '@ui/dom';
import { checkDisplayName, NAME_MAX, saveDisplayName, type NameStorage } from './display-name';

export interface DisplayNameControl {
  readonly root: HTMLElement;
}

const MESSAGES = {
  short: 'Name is too short.',
  long: 'Name is too long.',
  chars: 'Use letters, numbers, spaces, _ or -.',
  rude: 'Please pick a friendlier name.',
} as const;

const SESSION_ONLY_MSG = 'Name kept for this visit only.';

export const DISPLAY_NAME_ID = 'displayName';
export const DISPLAY_NAME_MSG_CLASS = 'display-name-msg';

// The first control in a document keeps the id `displayName`; later ones get `displayName-2`, ... so ids never clash.
function freeId(base: string): string {
  let id = base;
  for (let n = 2; document.getElementById(id) || document.getElementById(`${id}Msg`); n++) id = `${base}-${String(n)}`;
  return id;
}

export function createDisplayNameControl(storage: NameStorage | undefined, current: string, onSaved: (name: string) => void): DisplayNameControl {
  const root = el('label', 'display-name', 'Your name ');
  const input = document.createElement('input');
  input.type = 'text';
  const id = freeId(DISPLAY_NAME_ID);
  root.htmlFor = id;
  input.id = id;
  input.setAttribute('aria-describedby', `${id}Msg`);
  input.maxLength = NAME_MAX;
  input.value = current;
  const msg = el('span', DISPLAY_NAME_MSG_CLASS);
  msg.id = `${id}Msg`;
  msg.setAttribute('role', 'status');
  input.addEventListener('change', () => {
    const c = checkDisplayName(input.value);
    if (!c.ok) {
      msg.textContent = MESSAGES[c.reason];
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    input.removeAttribute('aria-invalid');
    const r = saveDisplayName(storage, c.name);
    msg.textContent = r.saved === false ? SESSION_ONLY_MSG : '';
    input.value = c.name;
    onSaved(c.name);
  });
  root.append(input, msg);
  return { root };
}
