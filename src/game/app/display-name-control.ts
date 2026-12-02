// Small name field for a settings-style panel; the lobby mounts it. Saves on change when the name passes the check.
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

// The first control in a document keeps the id `displayName`; later ones get `displayName-2`, ... so ids never clash.
function freeId(base: string): string {
  let id = base;
  for (let n = 2; document.getElementById(id) || document.getElementById(`${id}Msg`); n++) id = `${base}-${String(n)}`;
  return id;
}

export function createDisplayNameControl(storage: NameStorage | undefined, current: string, onSaved: (name: string) => void): DisplayNameControl {
  const root = document.createElement('label');
  root.className = 'display-name';
  root.textContent = 'Your name ';
  const input = document.createElement('input');
  input.type = 'text';
  const id = freeId('displayName');
  root.htmlFor = id;
  input.id = id;
  input.setAttribute('aria-describedby', `${id}Msg`);
  input.maxLength = NAME_MAX;
  input.value = current;
  const msg = document.createElement('span');
  msg.className = 'display-name-msg';
  msg.id = `${id}Msg`;
  msg.setAttribute('role', 'status');
  input.addEventListener('change', () => {
    const c = checkDisplayName(input.value);
    if (!c.ok) {
      msg.textContent = MESSAGES[c.reason];
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    msg.textContent = '';
    input.removeAttribute('aria-invalid');
    saveDisplayName(storage, c.name);
    input.value = c.name;
    onSaved(c.name);
  });
  root.append(input, msg);
  return { root };
}
