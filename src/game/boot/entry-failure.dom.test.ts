// @vitest-environment happy-dom
// The inline script of index.html: the one thing still running when the entry file does not.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import page from '../../../index.html?raw';
import { OFFLINE_ADVICE } from '../platform/reload-advice';

type OnError = (e: { target: unknown }) => void;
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

  it('names the connection while the browser is offline', () => {
    onLine = false;
    fail({ target: script() });
    expect(box().querySelector('p')?.textContent).toBe(`The game did not load. ${OFFLINE_ADVICE}`);
  });

  it('ignores a picture that fails, and does nothing once the game has taken the page over', () => {
    fail({ target: document.createElement('img') });
    expect(box().textContent).toBe('Loading...');
    document.body.replaceChildren();
    expect(() => { fail({ target: win }); }).not.toThrow();
  });
});
