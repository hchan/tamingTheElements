// @vitest-environment happy-dom
// Safari before 17.4 has no Element.checkVisibility: a control hidden by CSS must still not be a Tab or gamepad stop.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installTabWrap, tabStops } from './tab-wrap';
import { pressTab } from './tab-wrap-kit';

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', { value: undefined, configurable: true });
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  document.head.replaceChildren();
  document.body.replaceChildren();
});

const page = (html: string): HTMLElement => {
  const style = document.createElement('style');
  style.textContent = '.gone { display: none; } .unseen { visibility: hidden; }';
  document.head.append(style);
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  return root;
};

describe('tabStops without checkVisibility', () => {
  it('skips controls hidden by CSS, on themselves or on a parent', () => {
    const root = page(
      '<a href="#x" id="top" class="gone">Back</a><button id="a">a</button>'
      + '<div class="gone"><button id="in">in</button></div><button id="v" class="unseen">v</button><button id="z">z</button>',
    );
    expect(tabStops(root).map((n) => n.id)).toEqual(['a', 'z']);
  });

  it('skips the summary of a section inside a closed one, so the gamepad does not stick on it', () => {
    const root = page(
      '<details><summary id="outer">Moves</summary><details><summary id="hero">Hero</summary><button id="deep">x</button></details></details>'
      + '<button id="next">next</button>',
    );
    expect(tabStops(root).map((n) => n.id)).toEqual(['outer', 'next']);
    root.querySelector('details')?.setAttribute('open', '');
    expect(tabStops(root).map((n) => n.id)).toEqual(['outer', 'hero', 'next']);
  });

  it('wraps Tab to the first control on screen, not to a hidden one', () => {
    const root = page('<a href="#x" id="top" class="gone">Back</a><button id="a">a</button><button id="z">z</button>');
    const off = installTabWrap(() => root);
    root.querySelector<HTMLElement>('#z')?.focus();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement?.id).toBe('a');
    off();
  });
});
