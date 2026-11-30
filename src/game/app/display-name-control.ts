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

export function createDisplayNameControl(storage: NameStorage | undefined, current: string, onSaved: (name: string) => void): DisplayNameControl {
  const root = document.createElement('label');
  root.className = 'display-name';
  root.textContent = 'Your name ';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'displayName';
  input.maxLength = NAME_MAX;
  input.value = current;
  const msg = document.createElement('span');
  msg.className = 'display-name-msg';
  msg.setAttribute('role', 'status');
  input.addEventListener('change', () => {
    const c = checkDisplayName(input.value);
    if (!c.ok) {
      msg.textContent = MESSAGES[c.reason];
      return;
    }
    msg.textContent = '';
    saveDisplayName(storage, c.name);
    input.value = c.name;
    onSaved(c.name);
  });
  root.append(input, msg);
  return { root };
}
