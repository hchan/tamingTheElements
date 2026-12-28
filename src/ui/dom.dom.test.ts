// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backLink, byId, el, ensureCss, markMoreBelow, menuButton, statusEl, svgEl } from './dom';

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('el', () => {
  it('creates a bare element with no class or text', () => {
    const n = el('section');
    expect(n.tagName).toBe('SECTION');
    expect(n.className).toBe('');
    expect(n.textContent).toBe('');
  });
  it('sets class and text', () => {
    const n = el('p', 'a b', 'hello');
    expect(n.className).toBe('a b');
    expect(n.textContent).toBe('hello');
  });
  it('treats text as text, never markup', () => {
    const n = el('div', undefined, '<img src=x onerror=alert(1)>');
    expect(n.children).toHaveLength(0);
    expect(n.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('statusEl', () => {
  it('creates an element with class and role=status', () => {
    const n = statusEl('p', 'x');
    expect(n.outerHTML).toBe('<p class="x" role="status"></p>');
  });
});

describe('svgEl', () => {
  it('creates a namespaced element with attributes and optional text', () => {
    const t = svgEl('text', { x: '1', class: 'a' }, 'hi');
    expect(t.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(t.getAttribute('x')).toBe('1');
    expect(t.getAttribute('class')).toBe('a');
    expect(t.textContent).toBe('hi');
    expect(svgEl('g', {}).textContent).toBe('');
  });
});

describe('byId', () => {
  it('returns the element with that id', () => {
    const n = el('div');
    n.id = 'here';
    document.body.append(n);
    expect(byId('here')).toBe(n);
  });
  it('throws a named error when missing', () => {
    expect(() => byId('nope')).toThrow('Missing element #nope');
  });
});

describe('markMoreBelow', () => {
  const box = (top: number, client: number, height: number): HTMLElement => {
    const b = el('div');
    document.body.append(b);
    Object.defineProperty(b, 'scrollTop', { value: top, configurable: true, writable: true });
    Object.defineProperty(b, 'clientHeight', { value: client, configurable: true });
    Object.defineProperty(b, 'scrollHeight', { value: height, configurable: true });
    return b;
  };
  it('sets data-more while content continues below and clears it at the end', () => {
    const b = box(0, 100, 300);
    const update = markMoreBelow(b);
    update();
    expect(b.hasAttribute('data-more')).toBe(true);
    (b as unknown as { scrollTop: number }).scrollTop = 200;
    b.dispatchEvent(new Event('scroll'));
    expect(b.hasAttribute('data-more')).toBe(false);
  });
  // Firefox makes any overflowing scroll box a Tab stop. On the pickers the "Jump to Fight" chip makes the box overflow only while
  // focused, so Tab went to the box, the chip collapsed, the box stopped overflowing and focus fell to the body, for ever.
  it('keeps the box out of the Tab order (Firefox trapped Tab between Jump to Fight and the body)', () => {
    const b = box(0, 100, 300);
    markMoreBelow(b);
    expect(b.getAttribute('tabindex')).toBe('-1');
  });
  it('ignores a 2 px rounding remainder', () => {
    const b = box(0, 100, 101);
    markMoreBelow(b)();
    expect(b.hasAttribute('data-more')).toBe(false);
  });
  it('re-checks on resize and disconnects the observer once the box is detached', () => {
    const cbs: (() => void)[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          cbs.push(cb);
        }
        observe(): void {}
        disconnect = disconnect;
      },
    );
    const b = box(0, 100, 300);
    markMoreBelow(b);
    cbs[0]?.();
    expect(b.hasAttribute('data-more')).toBe(true);
    b.remove();
    cbs[0]?.();
    expect(disconnect).toHaveBeenCalled();
  });
});

describe('ensureCss', () => {
  it('adds one stylesheet link per id and points at assets/css/<file>', () => {
    // happy-dom cannot load stylesheets; treat the disabled load as a success so it stays quiet.
    (
      window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }
    ).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;
    ensureCss('ensureCssTest', 'x.css');
    ensureCss('ensureCssTest', 'x.css');
    const links = document.head.querySelectorAll<HTMLLinkElement>('#ensureCssTest');
    expect(links).toHaveLength(1);
    expect(links[0]?.rel).toBe('stylesheet');
    expect(links[0]?.getAttribute('href')).toMatch(/assets\/css\/x\.css$/);
    links[0]?.remove();
  });

  it('forgets a stylesheet that did not load, so the next use asks again', () => {
    const failed = vi.fn();
    ensureCss('ensureCssLost', 'lost.css', failed);
    const first = byId('ensureCssLost');
    first.dispatchEvent(new Event('error'));
    expect(failed).toHaveBeenCalled();
    expect(document.getElementById('ensureCssLost')).toBeNull();
    ensureCss('ensureCssLost', 'lost.css');
    const second = document.getElementById('ensureCssLost');
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);
    second?.remove();
  });
});

describe('menuButton', () => {
  it('builds a typed menuButton with optional id and click handler', () => {
    const onClick = vi.fn();
    const b = menuButton('Go', onClick, 'goBtn');
    expect(b.tagName).toBe('BUTTON');
    expect(b.className).toBe('menuButton');
    expect(b.type).toBe('button');
    expect(b.textContent).toBe('Go');
    expect(b.id).toBe('goBtn');
    b.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    const bare = menuButton('Bare');
    expect(bare.id).toBe('');
    bare.click();
  });
});

describe('backLink', () => {
  it('builds a menuLink anchor to #main by default', () => {
    const a = backLink();
    expect(a.tagName).toBe('A');
    expect(a.textContent).toBe('Back');
    expect(a.getAttribute('href')).toBe('#main');
    expect(a.className).toBe('menuLink');
  });
  it('accepts an href and class override', () => {
    const a = backLink('#settings', 'x');
    expect(a.getAttribute('href')).toBe('#settings');
    expect(a.className).toBe('x');
  });
});
