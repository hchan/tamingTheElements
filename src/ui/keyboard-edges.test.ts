import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backHash, escapeOwner, installMenuKeys } from './keyboard';

class FakeEl {
  readonly tagName = 'DIV';
  constructor(
    private readonly ce: string | null,
    readonly isContentEditable = false,
  ) {}
  hasAttribute(): boolean {
    return false;
  }
  getAttribute(name: string): string | null {
    return name === 'contenteditable' ? this.ce : null;
  }
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', FakeEl);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('backHash and escapeOwner', () => {
  it('names where Escape goes per route', () => {
    for (const r of ['main', 'loading', 'arcade', 'tour', 'tutorial']) expect(backHash(r)).toBeNull();
    expect(backHash('character')).toBe('#garrison');
    expect(backHash('guide')).toBe('#help');
    expect(backHash('settings')).toBe('#main');
  });

  it('says who owns Escape', () => {
    expect(escapeOwner('main')).toBe('none');
    expect(escapeOwner('loading')).toBe('none');
    for (const r of ['arcade', 'tour', 'tutorial']) expect(escapeOwner(r)).toBe('self');
    for (const r of ['settings', 'guide', 'character']) expect(escapeOwner(r)).toBe('router');
  });
});

describe('contenteditable targets', () => {
  const escapeOn = (t: FakeEl): number => {
    let handler: ((e: unknown) => void) | undefined;
    const doc = {
      addEventListener: (_: string, fn: (e: unknown) => void) => void (handler = fn),
      removeEventListener: () => void (handler = undefined),
      querySelector: () => null,
    } as unknown as Document;
    const navigate = vi.fn();
    installMenuKeys(doc, () => 'settings', navigate);
    handler?.({ key: 'Escape', defaultPrevented: false, repeat: false, target: t, preventDefault: () => undefined });
    return navigate.mock.calls.length;
  };

  it('keeps Escape for an editable element but goes back for contenteditable="false"', () => {
    expect(escapeOn(new FakeEl(''))).toBe(0);
    expect(escapeOn(new FakeEl('true'))).toBe(0);
    expect(escapeOn(new FakeEl(null, true))).toBe(0);
    expect(escapeOn(new FakeEl('false'))).toBe(1);
    expect(escapeOn(new FakeEl(null))).toBe(1);
  });
});
