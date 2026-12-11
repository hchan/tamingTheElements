// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createDisplayNameControl, DISPLAY_NAME_ID, DISPLAY_NAME_MSG_CLASS } from './display-name-control';
import { DISPLAY_NAME_KEY } from './display-name';
import { rot13 } from '../net/ws/chat-filter';
import words from '../net/ws/chat-words.json';

function setup() {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  const saved: string[] = [];
  const c = createDisplayNameControl(storage, 'Start', (n) => saved.push(n));
  document.body.append(c.root);
  const input = c.root.querySelector(`#${DISPLAY_NAME_ID}`) as HTMLInputElement;
  const msg = c.root.querySelector(`.${DISPLAY_NAME_MSG_CLASS}`) as HTMLElement;
  const type = (v: string) => { input.value = v; input.dispatchEvent(new Event('change')); };
  return { data, saved, input, msg, type };
}

afterEach(() => { document.body.replaceChildren(); });

describe('display name control', () => {
  it('shows the current name and saves a valid edit', () => {
    const t = setup();
    expect(t.input.value).toBe('Start');
    t.type(' New Name ');
    expect(t.data.get(DISPLAY_NAME_KEY)).toBe('New Name');
    expect(t.saved).toEqual(['New Name']);
    expect(t.input.value).toBe('New Name');
  });
  it('says the name is kept for this visit only when storage throws, and stays quiet on a normal save', () => {
    const ok = setup();
    ok.type('Fine Name');
    expect(ok.msg.textContent).toBe('');
    document.body.replaceChildren();
    const saved: string[] = [];
    const c = createDisplayNameControl({ getItem: () => null, setItem: () => { throw new Error('quota'); } }, 'Start', (n) => saved.push(n));
    document.body.append(c.root);
    const input = c.root.querySelector(`#${DISPLAY_NAME_ID}`) as HTMLInputElement;
    const msg = c.root.querySelector(`.${DISPLAY_NAME_MSG_CLASS}`) as HTMLElement;
    input.value = 'Other Name';
    input.dispatchEvent(new Event('change'));
    expect(msg.textContent).toMatch(/this visit only/);
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(saved).toEqual(['Other Name']);
  });
  it('refuses a rude name with a message and keeps storage untouched', () => {
    const t = setup();
    t.type(rot13(words[0] as string));
    expect(t.data.size).toBe(0);
    expect(t.saved).toEqual([]);
    expect(t.msg.textContent).toContain('friendlier');
    expect(t.input.getAttribute('aria-invalid')).toBe('true');
    expect(t.msg.id).not.toBe('');
    expect(t.input.getAttribute('aria-describedby')).toBe(t.msg.id);
  });
  it('clears aria-invalid after a valid edit', () => {
    const t = setup();
    t.type(rot13(words[0] as string));
    expect(t.input.getAttribute('aria-invalid')).toBe('true');
    t.type('Good Name');
    expect(t.input.hasAttribute('aria-invalid')).toBe(false);
    expect(t.input.getAttribute('aria-describedby')).toBe(t.msg.id);
  });
});

describe('display name control ids', () => {
  it('gives two controls in one document unique ids, each label targeting its own input', () => {
    const storage = { getItem: () => null, setItem: () => undefined };
    const a = createDisplayNameControl(storage, 'A', () => undefined);
    document.body.append(a.root);
    const b = createDisplayNameControl(storage, 'B', () => undefined);
    document.body.append(b.root);
    const ids = [a, b].flatMap((c) => [...c.root.querySelectorAll('[id]')].map((e) => e.id));
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    for (const c of [a, b]) {
      const input = c.root.querySelector('input') as HTMLInputElement;
      const msg = c.root.querySelector(`.${DISPLAY_NAME_MSG_CLASS}`) as HTMLElement;
      expect((c.root as HTMLLabelElement).htmlFor).toBe(input.id);
      expect(input.getAttribute('aria-describedby')).toBe(msg.id);
    }
  });
});
