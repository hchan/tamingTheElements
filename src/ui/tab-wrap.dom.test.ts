// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { installTabWrap, tabStops } from './tab-wrap';
import { expectTabWraps, pressTab } from './tab-wrap-kit';

afterEach(() => {
  document.body.replaceChildren();
});

const page = (html: string): HTMLElement => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  return root;
};

describe('installTabWrap', () => {
  it('keeps one stop per radio group and wraps Shift+Tab from the checked radio', () => {
    const root = page(
      '<input type="radio" name="g" id="a"><input type="radio" name="g" id="b" checked><button id="z">z</button>',
    );
    expect(tabStops(root).map((n) => n.id)).toEqual(['b', 'z']);
    installTabWrap(() => root);
    root.querySelector<HTMLElement>('#b')?.focus();
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement?.id).toBe('z');
  });

  it('treats controls inside a disabled fieldset as unreachable', () => {
    const root = page('<button id="a">a</button><fieldset disabled><button id="x">x</button></fieldset><button id="z">z</button>');
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 'z']);
  });

  it('skips hidden, disabled and closed-details stops, and wraps both ways', () => {
    const root = page(
      '<a href="#a" id="a">a</a><button hidden>h</button><button disabled>d</button><details><summary id="s">s</summary><button id="in">x</button></details><button id="z">z</button>',
    );
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 's', 'z']);
    const off = installTabWrap(() => root);
    expectTabWraps(root);
    off();
    root.querySelector<HTMLElement>('#z')?.focus();
    expect(pressTab(false)).toBe(false);
  });

  it('re-enters from the BODY but leaves focus outside the root alone', () => {
    const root = page('<button id="a">a</button><button id="b">b</button>');
    const other = document.createElement('input');
    document.body.append(other);
    const off = installTabWrap(() => root);
    other.focus();
    expect(pressTab(false)).toBe(false);
    other.blur();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('a');
    off();
  });

  it('tabStops honours a custom selector and still filters unreachable nodes', () => {
    const root = page(
      '<button class="s" id="a">a</button><button id="b">b</button><button class="s" id="c" disabled>c</button><a class="s" href="#d" id="d">d</a>',
    );
    expect(tabStops(root, '.s').map((n) => n.id)).toEqual(['a', 'd']);
    expect(tabStops(root, '.none')).toEqual([]);
  });

  it('installTabWrap with an empty root does not throw and leaves Tab alone', () => {
    const root = page('');
    const off = installTabWrap(() => root);
    expect(tabStops(root)).toEqual([]);
    expect(() => pressTab(false)).not.toThrow();
    expect(pressTab(false)).toBe(false);
    off();
  });

  it('leaves Tab to the browser when a non-stop inside the root has focus', () => {
    const root = page('<button id="a">a</button><h2 id="h" tabindex="-1">h</h2><button id="b">b</button>');
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#h')?.focus();
    expect(document.activeElement?.id).toBe('h');
    expect(pressTab(false)).toBe(false);
    expect(pressTab(true)).toBe(false);
    expect(document.activeElement?.id).toBe('h');
    off();
  });

  it('skips a CSS-hidden stop (checkVisibility false) when wrapping both ways', () => {
    const root = page('<a href="#t" id="t">t</a><button id="b">b</button><button id="z">z</button>');
    const hidden = root.querySelector<HTMLElement>('#t');
    if (hidden) hidden.checkVisibility = () => false;
    expect(tabStops(root).map((n) => n.id)).toEqual(['b', 'z']);
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#z')?.focus();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('b');
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement?.id).toBe('z');
    off();
  });
});
