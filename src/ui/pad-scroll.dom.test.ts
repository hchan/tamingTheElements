// @vitest-environment happy-dom
// What Up and Down scroll: the window on a long page, else a box that scrolls by itself inside it (About, Settings).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from './pad-nav';
import { scrollFirst } from './pad-scroll';
import { aboutScreen } from './screens/about';

const VIEW = 700;
let pageHeight = VIEW;
let pageTop = 0;

beforeEach(() => {
  pageHeight = VIEW;
  pageTop = 0;
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEW });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => pageTop });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => pageHeight });
  vi.spyOn(window, 'scrollBy').mockImplementation((_x?: number | ScrollToOptions, y?: number) => {
    pageTop = Math.max(0, Math.min(pageHeight - VIEW, pageTop + (y ?? 0)));
  });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const rect = (top: number): DOMRect => ({ top, bottom: top + 40 }) as DOMRect;

/** Makes `el` a box 100 px down the window, `seen` px tall over `full` px of content, that scrolls by itself. */
function scroller(el: HTMLElement, full = 1000, seen = 400): HTMLElement {
  let top = 0;
  el.style.overflowY = 'auto';
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: seen });
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: full });
  Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => top, set: (y: number) => { top = Math.max(0, Math.min(full - seen, y)); } });
  el.getBoundingClientRect = () => ({ top: 100, bottom: 100 + seen }) as DOMRect;
  return el;
}

/** A control `at` px down the box's content, or fixed at `at` px down the window when it is outside. */
function control(parent: HTMLElement, at: number): HTMLElement {
  const b = document.createElement('button');
  b.getBoundingClientRect = () => rect(parent === document.body ? at : 100 + at - parent.scrollTop);
  parent.append(b);
  return b;
}

function box(): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  return scroller(el);
}

describe('scrollFirst on the window', () => {
  it('leaves a page that fits to the focus', () => {
    expect(scrollFirst(document, undefined, 1)).toBe(false);
    expect(scrollFirst(document, undefined, -1)).toBe(false);
  });

  it('scrolls three quarters of the window, then only what is left', () => {
    pageHeight = VIEW + 600;
    expect(scrollFirst(document, undefined, 1)).toBe(true);
    expect(pageTop).toBe(525);
    expect(scrollFirst(document, undefined, 1)).toBe(true);
    expect(pageTop).toBe(600);
    expect(scrollFirst(document, undefined, 1)).toBe(false);
  });
});

describe('scrollFirst on a box that scrolls inside the page', () => {
  it('shows the rest of the box before focus leaves it for a control below, and the start again upwards', () => {
    const panel = box();
    const below = control(document.body, 600);
    expect(scrollFirst(document, below, 1)).toBe(true);
    expect(panel.scrollTop).toBe(300);
    expect(scrollFirst(document, below, 1)).toBe(true);
    expect(scrollFirst(document, below, 1)).toBe(false);
    expect(panel.scrollTop).toBe(600);
    expect(scrollFirst(document, undefined, -1)).toBe(true);
    expect(panel.scrollTop).toBe(300);
  });

  it('lets focus move to a near control in the box, and scrolls towards a far one', () => {
    const panel = box();
    expect(scrollFirst(document, control(panel, 500), 1)).toBe(false);
    expect(scrollFirst(document, control(panel, 900), 1)).toBe(true);
    expect(panel.scrollTop).toBe(300);
  });

  it('leaves a box alone when the control pressed for is on the other side of it', () => {
    const above = control(document.body, 20);
    const panel = box();
    const below = control(document.body, 600);
    expect(scrollFirst(document, above, 1)).toBe(false);
    panel.scrollTop = 200;
    expect(scrollFirst(document, below, -1)).toBe(false);
    expect(panel.scrollTop).toBe(200);
  });

  it('ignores a box that clips rather than scrolls', () => {
    box().style.overflowY = 'hidden';
    expect(scrollFirst(document, undefined, 1)).toBe(false);
  });
});

describe('About by gamepad, where the panel scrolls and the page does not', () => {
  it('reaches the credits under the contact link before moving on to Back', () => {
    let down: number[] = [];
    let now = 0;
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
    });
    aboutScreen().mount(document.body);
    const panel = scroller(document.querySelector<HTMLElement>('.aboutPanel') as HTMLElement);
    const link = panel.querySelector('a') as HTMLElement;
    link.getBoundingClientRect = () => rect(400);
    link.focus();
    const poll = createPadNav(document);
    poll((now += 20));
    for (let i = 0; i < 2; i++) {
      for (const held of [[13], [], []]) {
        down = held;
        poll((now += 20));
      }
    }
    expect(panel.scrollTop).toBe(600);
    expect(document.activeElement).toBe(link);
  });
});
