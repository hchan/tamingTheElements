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

describe('tabStops edges', () => {
  it('skips a control inside an inert subtree', () => {
    const root = page('<button id="a">a</button><div inert><button id="x">x</button></div><button id="z">z</button>');
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 'z']);
  });

  it('takes the first radio of an unchecked group, not the last', () => {
    const root = page('<input type="radio" name="g" id="a"><input type="radio" name="g" id="b"><button id="z">z</button>');
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 'z']);
  });

  it('keeps every radio that has no group name', () => {
    const root = page('<input type="radio" id="a"><input type="radio" id="b">');
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 'b']);
  });
});

describe('installTabWrap modifiers', () => {
  it.each(['altKey', 'ctrlKey', 'metaKey'] as const)('leaves Tab with %s held to the browser', (mod) => {
    const root = page('<button id="a">a</button><button id="z">z</button>');
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#z')?.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', [mod]: true, bubbles: true, cancelable: true });
    document.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(document.activeElement?.id).toBe('z');
    expect(pressTab(false)).toBe(true);
    off();
  });
});
