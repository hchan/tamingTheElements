// @vitest-environment happy-dom
// The inline script of index.html: the one thing still running when the entry file does not.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import page from '../../../index.html?raw';
import { OFFLINE_ADVICE } from '../platform/reload-advice';

type OnError = (e: { target: unknown; filename?: string; message?: string }) => void;
const win = {};
const reload = vi.fn();
let onLine = true;
let fail: OnError;

beforeEach(() => {
  onLine = true;
  reload.mockReset();
  document.body.innerHTML = '<div id="loadingMessage">Loading...</div>';
  const code = /<script>([\s\S]*?)<\/script>/.exec(page)?.[1];
  if (!code) throw new Error('no inline script in index.html');
  const listen = (type: string, fn: OnError, capture: boolean): void => {
    // Capture: a script element's error does not bubble.
    if (type === 'error' && capture) fail = fn;
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the page's own script against fakes
  const run = new Function('addEventListener', 'window', 'document', 'navigator', 'location', code) as (...args: unknown[]) => void;
  run(listen, win, document, { get onLine() { return onLine; } }, { reload });
});

const box = (): HTMLElement => document.getElementById('loadingMessage') as HTMLElement;
const script = (): HTMLScriptElement => document.createElement('script');

describe('the entry file that does not start', () => {
  it.each([
    ['that did not load', script],
    ['that threw', () => win],
  ])('turns Loading into a message with a Reload button: a file %s', (_why, target) => {
    fail({ target: target() });
    expect(box().getAttribute('role')).toBe('alert');
    expect(box().querySelector('p')?.textContent).toBe('The game did not load. Reload the page to fix it.');
    expect(box().textContent).not.toContain('Loading...');
    const button = box().querySelector('button');
    expect(button?.textContent).toBe('Reload page');
    button?.click();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('still says it in a browser without replaceChildren, which is too old to read the game', () => {
    Object.defineProperty(box(), 'replaceChildren', { value: undefined });
    fail({ target: win, message: 'Uncaught SyntaxError: Unexpected token' });
    expect(box().textContent).not.toContain('Loading...');
    expect(box().querySelector('button')?.textContent).toBe('Reload page');
  });

  it('does not promise that a reload fixes a file the browser cannot read', () => {
    fail({ target: win, message: 'Uncaught SyntaxError: Unexpected token' });
    expect(box().querySelector('p')?.textContent).toBe('The game did not load. Reload the page. If that does not help, update your browser.');
  });

  it('names the connection while the browser is offline', () => {
    onLine = false;
    fail({ target: script() });
    expect(box().querySelector('p')?.textContent).toBe(`The game did not load. ${OFFLINE_ADVICE}`);
  });

  it.each([
    ['threw', () => ({ target: win, filename: 'chrome-extension://abc/content.js', message: 'Uncaught TypeError' })],
    ['threw in Firefox', () => ({ target: win, filename: 'moz-extension://abc/content.js' })],
    ['threw with its address hidden', () => ({ target: win, filename: '', message: 'Script error.' })],
    ['did not load', () => ({ target: Object.assign(script(), { src: 'safari-web-extension://abc/x.js' }) })],
  ])("keeps Loading for a browser extension's script that %s", (_why, event) => {
    fail(event());
    expect(box().textContent).toBe('Loading...');
  });

  it("still answers the game's own file by its address", () => {
    fail({ target: win, filename: 'https://example.test/assets/main-abcdefgh.js', message: 'Uncaught TypeError' });
    expect(box().getAttribute('role')).toBe('alert');
  });

  describe('the style file that did not load', () => {
    // Held outside the page: happy-dom fails a connected stylesheet link by itself, at once.
    let head = document.createElement('div');
    const sheet = (): HTMLLinkElement => {
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet' });
      link.setAttribute('href', 'assets/index-abc.css');
      head.append(link);
      return link;
    };
    const links = (): HTMLLinkElement[] => [...head.querySelectorAll('link')];
    const note = (): Element | null => document.querySelector('[role=alert]');
    /** The second request, which happy-dom does not make: its failure is raised by hand. */
    const failAgain = (): void => {
      const again = links()[0] as HTMLLinkElement;
      fail({ target: again }); // the window listener hears it too, and must not ask a third time
      again.onerror?.(new Event('error'));
    };

    beforeEach(() => {
      head = document.createElement('div');
      vi.useFakeTimers();
    });
    afterEach(() => { vi.useRealTimers(); });

    it('is asked for once more, and nothing is said meanwhile', () => {
      const first = sheet();
      fail({ target: first });
      vi.advanceTimersByTime(300);
      expect(links()).toHaveLength(1);
      expect(links()[0]).not.toBe(first);
      expect(links()[0]?.getAttribute('href')).toBe('assets/index-abc.css');
      expect(box().textContent).toBe('Loading...');
      expect(note()).toBeNull();
    });

    it('that fails twice is said once, with Reload, outside the box the game takes over', () => {
      fail({ target: sheet() });
      vi.advanceTimersByTime(300);
      box().remove(); // the game has drawn its menu
      failAgain();
      vi.advanceTimersByTime(5000);
      expect(links()).toHaveLength(1);
      expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
      expect(note()?.querySelector('p')?.textContent).toBe('Part of the game did not load. Reload the page to fix it.');
      note()?.querySelector('button')?.click();
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('names the connection while the browser is offline', () => {
      onLine = false;
      fail({ target: sheet() });
      vi.advanceTimersByTime(300);
      failAgain();
      expect(note()?.querySelector('p')?.textContent).toBe(`Part of the game did not load. ${OFFLINE_ADVICE}`);
    });

    it('is left to the game once the game has taken the page over', () => {
      const late = sheet();
      box().remove();
      fail({ target: late });
      vi.advanceTimersByTime(5000);
      expect(links()[0]).toBe(late);
    });
  });

  it('ignores a picture that fails, and does nothing once the game has taken the page over', () => {
    fail({ target: document.createElement('img') });
    expect(box().textContent).toBe('Loading...');
    document.body.replaceChildren();
    expect(() => { fail({ target: win }); }).not.toThrow();
  });
});

describe('a browser that never runs the entry file', () => {
  it('says that JavaScript is needed when it is off, in place of Loading', () => {
    const [head = '', body = ''] = page.split('</head>');
    expect(/<noscript>\s*<style>\s*#loadingMessage\s*\{\s*display:\s*none/.test(head)).toBe(true);
    const said = /<noscript>([\s\S]*?)<\/noscript>/.exec(body)?.[1] ?? '';
    expect(said).toContain('The game needs JavaScript. Turn it on, then reload the page.');
  });

  it('says that it is too old when it does not know module scripts', () => {
    const code = /<script nomodule>([\s\S]*?)<\/script>/.exec(page)?.[1] ?? '';
    document.body.innerHTML = '<div id="loadingMessage">Loading...</div>';
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the page's own script
    (new Function('document', code) as (d: Document) => void)(document);
    expect(document.getElementById('loadingMessage')?.textContent).toBe('This browser is too old to run the game. Update it, or use a newer one.');
    // After the box it writes into, or there is nothing to find yet.
    expect(page.indexOf('<script nomodule>')).toBeGreaterThan(page.indexOf('id="loadingMessage"'));
  });
});
