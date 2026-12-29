import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav, installPadNav, SETTLE_MS } from './pad-nav';

/** Which pads the menu keys read, when they stand down, and what they do without any pad. */
const A = 0;
const B = 1;
const DOWN = 13;

/** Buttons held per pad index; a null entry is an unplugged slot. */
let slots: (number[] | null)[] = [[]];
let now = 0;
let poll: (nowMs: number) => boolean;
const getGamepads = vi.fn(() => slots.map((down, index) =>
  down === null ? null : { index, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }));

beforeEach(() => {
  slots = [[]];
  now = 0;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: getGamepads });
  poll = createPadNav(document);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const tick = (): void => {
  now += 16;
  poll(now);
};
const press = (button: number, index = 0): void => {
  slots[index] = [button];
  tick();
  slots[index] = [];
  tick();
};
const page = (html: string): void => {
  document.body.innerHTML = html;
  tick();
};
const focused = (): string => document.activeElement?.id ?? '';
/** How many times B reached the page as Escape. */
const escapes = (): (() => number) => {
  const seen = vi.fn();
  document.body.addEventListener('keydown', (e) => { if (e.key === 'Escape') seen(); });
  return () => seen.mock.calls.length;
};

const picker = (second: string): string => `<div class="rosterPick"><button id="hero" class="heroTile vsCursor1${second}">Hero</button></div><button id="fight">Fight!</button>`;

describe('pad menu keys and a second pad', () => {
  it('stays Player 2\'s on the two-player picker when Player 1\'s goes away, and follows Player 1\'s back', () => {
    slots = [[], []];
    page(picker(' vsCursor2'));
    document.getElementById('fight')?.focus();
    slots[0] = null;
    tick();
    press(DOWN, 1);
    press(DOWN, 1);
    expect(focused()).toBe('fight');
    slots[0] = [];
    tick();
    press(DOWN);
    expect(focused()).toBe('hero');
  });

  it('stays Player 2\'s when it comes back under a lower index than Player 1\'s', () => {
    slots = [null, [], []];
    page(picker(' vsCursor2'));
    document.getElementById('fight')?.focus();
    slots[2] = null;
    tick();
    slots[0] = [];
    tick();
    press(DOWN, 0);
    press(DOWN, 0);
    expect(focused()).toBe('fight');
    press(DOWN, 1);
    expect(focused()).toBe('hero');
  });

  it('takes over where no second player is picking', () => {
    slots = [[], []];
    page(picker(''));
    document.getElementById('fight')?.focus();
    slots[0] = null;
    tick();
    press(DOWN, 1);
    press(DOWN, 1);
    expect(focused()).toBe('hero');
  });
});

describe('pad menu keys with two dialogs open', () => {
  it('moves in the topmost one (the last in the page), not the one under it', () => {
    page('<div aria-modal="true"><button id="under">a</button></div><div aria-modal="true"><button id="top">b</button></div>');
    press(DOWN);
    expect(focused()).toBe('top');
  });
});

describe('pad menu keys while a fight loads', () => {
  it.each([
    ['the Loading heading', '<div id="battle"><h1>Loading...</h1></div><button id="quit">Quit</button>'],
    ['a game host still booting', '<div id="battle"><div id="game"></div></div><button id="quit">Quit</button>'],
    ['Training before and during its boot', '<div id="trainingArena" data-fight=""></div><a id="back" href="#help">Back</a>'],
  ])('leaves B and the d-pad alone: %s', (_name, html) => {
    page(html);
    const seen = escapes();
    press(B);
    press(DOWN);
    press(DOWN);
    expect(seen()).toBe(0);
    expect(focused()).toBe('');
  });

  it.each([
    ['a battle error screen', '<div id="battle"><div role="alert"><h1>The battle could not start</h1><a id="back" href="#main">Back to menu</a></div></div>'],
    ['a Training error screen', '<div id="trainingArena" data-fight=""><div role="alert"><a id="back" href="#main">Back to menu</a></div></div>'],
    ['Training with no fight', '<div id="trainingArena"></div><a id="back" href="#help">Back</a>'],
    ['the replay viewer', '<div id="replays"><div id="game"></div><a id="back" href="#main">Back</a></div>'],
  ])('keeps working on %s', (_name, html) => {
    page(html);
    now += SETTLE_MS;
    press(DOWN);
    press(DOWN);
    expect(focused()).toBe('back');
  });
});

describe('pad menu keys with nothing to read', () => {
  it('leaves the page unread while no pad is present', () => {
    slots = [];
    document.body.innerHTML = '<button>One</button>';
    const all = vi.spyOn(document, 'querySelectorAll');
    const one = vi.spyOn(document, 'querySelector');
    const byId = vi.spyOn(document, 'getElementById');
    tick();
    tick();
    expect(all).not.toHaveBeenCalled();
    expect(one).not.toHaveBeenCalled();
    expect(byId).not.toHaveBeenCalled();
  });

  it('stops its loop, without throwing, when the browser refuses the pads', () => {
    const frames: ((t: number) => void)[] = [];
    const cancelled: number[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { cancelled.push(id); });
    getGamepads.mockImplementationOnce(() => { throw new Error('refused'); });
    const off = installPadNav(document);
    expect(() => { frames[0]?.(16); }).not.toThrow();
    expect(cancelled).toEqual([frames.length]);
    off();
  });
});


describe('Player 1\'s pad pulled out mid-press with a second pad listed', () => {
  const two = (): (() => number) => {
    slots = [[], []];
    page('<button id="one">One</button><button id="two">Two</button>');
    const clicks = vi.fn();
    document.getElementById('one')?.addEventListener('click', clicks);
    document.getElementById('one')?.focus();
    return () => clicks.mock.calls.length;
  };

  it('does not read the pulled cable as letting go of A or B', () => {
    for (const button of [A, B]) {
      const clicked = two();
      const seen = escapes();
      slots[0] = [button];
      tick();
      slots[0] = null;
      tick();
      tick();
      expect(clicked()).toBe(0);
      expect(seen()).toBe(0);
      poll = createPadNav(document);
    }
  });

  it('does not take what already rests on the other pad for a new press', () => {
    slots = [[], [DOWN]];
    page('<button id="one">One</button><button id="two">Two</button>');
    document.getElementById('one')?.focus();
    slots[0] = null;
    for (let i = 0; i < 60; i++) tick();
    expect(focused()).toBe('one');
  });

  it('still hears the other pad\'s own presses afterwards', () => {
    const clicked = two();
    slots[0] = null;
    tick();
    press(A, 1);
    expect(clicked()).toBe(1);
  });
});
