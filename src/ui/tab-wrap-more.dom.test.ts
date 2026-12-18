// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { installTabWrap, tabStops } from './tab-wrap';
import { pressTab } from './tab-wrap-kit';

afterEach(() => {
  document.body.replaceChildren();
});

const page = (html: string): HTMLElement => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  return root;
};
const ids = (root: HTMLElement, sel?: string): string[] => tabStops(root, sel).map((n) => n.id);

describe('tabStops mutation kills', () => {
  it('excludes tabindex=-1 but keeps tabindex=0 and positive tabindex', () => {
    const root = page('<div tabindex="-1" id="m"></div><div tabindex="0" id="z"></div><div tabindex="2" id="p"></div>');
    expect(ids(root)).toEqual(['z', 'p']);
  });

  it('keeps stops inside a closed details when the root itself lives in that details', () => {
    const outer = page('<details id="d"><div id="inner"><button id="b">b</button><a href="#x" id="a">a</a></div></details>');
    const inner = outer.querySelector<HTMLElement>('#inner');
    expect(inner).not.toBeNull();
    if (inner) expect(ids(inner)).toEqual(['b', 'a']);
    expect(ids(outer)).toEqual([]);
  });

  it('a summary nested deeper than the details child is not a stop while closed, an open details exposes everything', () => {
    const root = page('<details id="c"><div><summary id="deep">s</summary></div><summary id="direct">d</summary></details><details open><div><button id="o">o</button></div></details>');
    expect(ids(root)).toEqual(['direct', 'o']);
  });

  it('keeps every unnamed radio as its own stop', () => {
    const root = page('<input type="radio" id="a"><input type="radio" id="b" checked><button id="z">z</button>');
    expect(ids(root)).toEqual(['a', 'b', 'z']);
  });

  it('radio groups with the same name in different forms each keep a stop', () => {
    const root = page(
      '<form id="f1"><input type="radio" name="g" id="a1"><input type="radio" name="g" id="a2"></form>' +
        '<form id="f2"><input type="radio" name="g" id="b1"><input type="radio" name="g" id="b2"></form>',
    );
    expect(ids(root)).toEqual(['a1', 'b1']);
  });

  it('a checked radio later in the group replaces an unchecked first one', () => {
    const root = page('<input type="radio" name="g" id="a"><input type="radio" name="g" id="b"><input type="radio" name="g" id="c" checked>');
    expect(ids(root)).toEqual(['c']);
  });
});

describe('installTabWrap mutation kills', () => {
  it('does nothing when the root is detached from the document', () => {
    const root = document.createElement('div');
    root.innerHTML = '<button id="a">a</button><button id="b">b</button>';
    const off = installTabWrap(() => root);
    expect(pressTab(false)).toBe(false);
    expect(pressTab(true)).toBe(false);
    off();
  });

  it('does nothing when getRoot returns null', () => {
    const off = installTabWrap(() => null);
    expect(pressTab(false)).toBe(false);
    off();
  });

  it('Shift+Tab on the second stop is left to the browser, on the first it wraps to the last', () => {
    const root = page('<button id="a">a</button><button id="b">b</button><button id="c">c</button>');
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#b')?.focus();
    expect(pressTab(true)).toBe(false);
    expect(document.activeElement?.id).toBe('b');
    root.querySelector<HTMLElement>('#a')?.focus();
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement?.id).toBe('c');
    off();
  });

  it('Shift+Tab from the BODY wraps to the last stop and Tab from the BODY to the first', () => {
    const root = page('<button id="a">a</button><button id="b">b</button>');
    const off = installTabWrap(() => root);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement?.id).toBe('b');
    (document.activeElement as HTMLElement | null)?.blur();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('a');
    off();
  });

  it('ignores a non-Tab key and a modified Tab', () => {
    const root = page('<button id="a">a</button><button id="b">b</button>');
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#b')?.focus();
    const send = (init: KeyboardEventInit): boolean => {
      const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      document.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    expect(send({ key: 'Enter' })).toBe(false);
    expect(send({ key: 'Tab', altKey: true })).toBe(false);
    expect(send({ key: 'Tab', ctrlKey: true })).toBe(false);
    expect(send({ key: 'Tab', metaKey: true })).toBe(false);
    expect(send({ key: 'Tab' })).toBe(true);
    off();
  });
});
