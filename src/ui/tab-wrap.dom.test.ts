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
});
