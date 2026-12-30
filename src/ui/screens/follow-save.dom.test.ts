// @vitest-environment happy-dom
// A page that follows a save written by another tab: newest value only, nothing after leaving, the keyboard kept.
import { afterEach, describe, expect, it } from 'vitest';
import { newGame, seedSfc32, type SaveV2 } from '@core/menu-index';
import { SAVE_KEY, type SaveStore } from '../../game/platform/storage/save-store';
import { followSave, focusAgain } from './follow-save';
import { objectivesScreen } from './objectives';

afterEach(() => {
  document.body.replaceChildren();
});

const otherTabWrites = (key: string = SAVE_KEY): void => {
  window.dispatchEvent(new StorageEvent('storage', { key }));
};
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** Reads that answer only when the test says so. */
function reads(): { read: () => Promise<string>; answer: ((v: string) => void)[]; refuse: (() => void)[] } {
  const answer: ((v: string) => void)[] = [];
  const refuse: (() => void)[] = [];
  const read = (): Promise<string> =>
    new Promise((resolve, reject) => {
      answer.push(resolve);
      refuse.push(() => {
        reject(new Error('unreadable'));
      });
    });
  return { read, answer, refuse };
}

describe('followSave', () => {
  it('shows only the newest read, whatever order they answer in', async () => {
    const r = reads();
    const shown: string[] = [];
    const stop = followSave(r.read, (v) => shown.push(v));
    otherTabWrites();
    otherTabWrites();
    r.answer[1]?.('new');
    r.answer[0]?.('old');
    await settle();
    expect(shown).toEqual(['new']);
    stop();
  });

  it('keeps what is shown when a read fails, and ignores other keys', async () => {
    const r = reads();
    const shown: string[] = [];
    const stop = followSave(r.read, (v) => shown.push(v));
    otherTabWrites('elsewhere');
    expect(r.answer).toHaveLength(0);
    otherTabWrites();
    r.refuse[0]?.();
    await settle();
    expect(shown).toEqual([]);
    stop();
  });

  it('reads no more once removed', () => {
    const r = reads();
    followSave(r.read, () => undefined)();
    otherTabWrites();
    expect(r.answer).toHaveLength(0);
  });
});

describe('focusAgain', () => {
  const HEAD = '<h1 tabindex="-1">T</h1><button id="kept">a</button>';
  const page = (): HTMLElement => {
    const el = document.createElement('div');
    el.innerHTML = `${HEAD}<button id="gone">b</button><a href="#main">Back</a>`;
    document.body.append(el);
    return el;
  };
  const redraw = (p: HTMLElement) => (): void => {
    p.innerHTML = `${HEAD}<a href="#main">Back</a>`;
  };
  const on = (p: HTMLElement, selector: string): void => {
    p.querySelector<HTMLElement>(selector)?.focus();
  };

  it('returns to the same control', () => {
    const p = page();
    on(p, '#kept');
    focusAgain(p, redraw(p));
    expect(document.activeElement).toBe(p.querySelector('#kept'));
  });

  it('goes to Back when the control has gone', () => {
    const p = page();
    on(p, '#gone');
    focusAgain(p, redraw(p));
    expect(document.activeElement?.textContent).toBe('Back');
  });

  it('takes no focus from outside the page', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    const p = page();
    outside.focus();
    focusAgain(p, redraw(p));
    expect(document.activeElement).toBe(outside);
  });
});

describe('the Objectives page follows another tab', () => {
  it('keeps the keyboard on Begin next chapter when the lines above it change', async () => {
    const fresh = newGame(seedSfc32(1, 'meta'), { now: () => 5 });
    const hero = fresh.garrison[0] as SaveV2['garrison'][number];
    // Chapter 2 is met by three heroes at level 10; a fourth changes the counts and nothing else.
    const met = (heroes: number): SaveV2 => ({
      ...fresh,
      chapter: 2,
      garrison: Array.from({ length: heroes }, (_, i) => ({ ...hero, id: String(i), experience: 20 })),
    });
    let stored = met(3);
    const store = { load: () => Promise.resolve({ ok: true, value: stored }) } as unknown as SaveStore;
    const screen = objectivesScreen({ store, navigate: () => undefined, captureKey: () => 'C' });
    screen.mount(document.body);
    await settle();
    const before = document.querySelector('button');
    before?.focus();
    stored = met(4);
    otherTabWrites();
    await settle();
    expect(document.querySelector('button')).not.toBe(before);
    expect(document.activeElement?.textContent).toBe('Begin next chapter');
    screen.unmount();
  });
});
