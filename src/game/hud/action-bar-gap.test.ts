import { afterEach, describe, expect, it, vi } from 'vitest';
import { slotWord } from './action-bar-tips';
import { showStrikeCues } from './action-bar-strike';
import { tagSlot } from './tag-slot';
import type { SlotKind } from './action-bar-types';

interface FakeEl {
  className: string;
  textContent: string;
  dataset: Record<string, string | undefined>;
  attrs: Record<string, string>;
  kids: FakeEl[];
  querySelector: (sel: string) => FakeEl | null;
  append: (c: FakeEl) => void;
  getAttribute: (k: string) => string | null;
  setAttribute: (k: string, v: string) => void;
}

function el(className = '', text = ''): FakeEl {
  const e: FakeEl = {
    className, textContent: text, dataset: {}, attrs: {}, kids: [],
    querySelector: (sel) => e.kids.find((k) => `.${k.className}` === sel) ?? null,
    append: (c) => { e.kids.push(c); },
    getAttribute: (k) => e.attrs[k] ?? null,
    setAttribute: (k, v) => { e.attrs[k] = v; },
  };
  return e;
}

function stubDoc(byId: Record<string, FakeEl>): void {
  vi.stubGlobal('document', { getElementById: (id: string) => byId[id] ?? null, createElement: () => el() });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('slotWord fallbacks', () => {
  it('prefers the slot note over the kind word', () => {
    expect(slotWord({ kind: 'trap', cmd: 0, note: 'Trap 7s' })).toBe('Trap 7s');
  });
  it('names every kind without a note', () => {
    const words: [SlotKind, string][] = [
      ['capture', 'Snag'], ['swap', 'Tag'], ['trap', 'Trap'], ['elemental', 'Element'], ['super', 'Super'], ['guard', 'Guard'],
      ['dash', 'Dash'], ['weather', 'Weather'], ['charge', 'Charge'], ['cleanse', 'Cleanse'], ['run', 'Run'],
    ];
    for (const [kind, word] of words) expect(slotWord({ kind, cmd: 0, note: '' })).toBe(word);
  });
});

describe('tagSlot', () => {
  it('defaults to the third box of a left-aligned 77px bar', () => {
    expect(tagSlot).toEqual({ x: 193.5, y: 640 });
  });
});

describe('showStrikeCues', () => {
  it('is a no-op without a document', () => {
    vi.stubGlobal('document', undefined);
    expect(() => { showStrikeCues([['Blast', 'Fire Blast']]); }).not.toThrow();
  });
  it('writes the cue span, size class and aria-label, idempotently', () => {
    const b1 = el();
    b1.kids.push(el('touchStrikeKey', 'J'));
    const b2 = el();
    stubDoc({ touchStrike1: b1, touchStrike2: b2 });
    const cues: [string, string][] = [['Adrenaline', 'Adrenaline'], ['Flame', '']];
    showStrikeCues(cues);
    showStrikeCues(cues);
    const span = b1.querySelector('.touchStrikeAbility');
    expect(span?.textContent).toBe('Adrenaline');
    expect(span?.dataset['len']).toBe('xl');
    expect(b1.kids.filter((k) => k.className === 'touchStrikeAbility')).toHaveLength(1);
    expect(b1.attrs['aria-label']).toBe('J Strike: Adrenaline');
    expect(b2.attrs['aria-label']).toBe('2 Strike');
    expect(b2.querySelector('.touchStrikeAbility')?.dataset['len']).toBeUndefined();
  });
  it('skips missing buttons and missing cues', () => {
    const b2 = el();
    stubDoc({ touchStrike2: b2 });
    showStrikeCues([['A', 'A']]);
    expect(b2.kids).toHaveLength(0);
  });
});
