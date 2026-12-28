// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { rot13 } from '../net/ws/chat-filter';
import words from '../net/ws/chat-words.json';
import { DISPLAY_NAME_KEY } from './display-name';
import { createDisplayNameControl, DISPLAY_NAME_ID } from './display-name-control';

/** Many scripts and keyboards write a letter as a base plus combining marks; such a name is still letters. */
function type(value: string): { saved: string | undefined; invalid: boolean } {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  const c = createDisplayNameControl(storage, 'Start', () => undefined);
  document.body.append(c.root);
  const input = c.root.querySelector<HTMLInputElement>(`#${DISPLAY_NAME_ID}`);
  if (!input) throw new Error('no name field');
  input.value = value;
  input.dispatchEvent(new Event('change'));
  return { saved: data.get(DISPLAY_NAME_KEY), invalid: input.getAttribute('aria-invalid') === 'true' };
}

afterEach(() => { document.body.replaceChildren(); });

const HINDI = 'निधि';
const THAI = 'มินนี';
const TAMIL = 'அருண்';

describe('a display name in a script with combining marks', () => {
  it.each([
    ['Hindi', HINDI],
    ['Thai', THAI],
    ['Tamil', TAMIL],
  ])('is saved: %s', (_name, value) => {
    expect(type(value)).toEqual({ saved: value, invalid: false });
  });

  it('is saved composed when the keyboard sends the accent on its own', () => {
    expect(type('José').saved).toBe('José');
  });

  it.each([
    ['only marks', '́́'],
    ['a mark after a space', 'ab ́'],
    ['a pile of marks', 'ab̸̸̸̸̸'],
  ])('is refused: %s', (_name, value) => {
    expect(type(value)).toEqual({ saved: undefined, invalid: true });
  });

  it('cannot hide a rude word under marks', () => {
    const [first = '', ...rest] = Array.from(rot13(words[0] as string));
    expect(type([first, '̸', ...rest].join(''))).toEqual({ saved: undefined, invalid: true });
  });
});
