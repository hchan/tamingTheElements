// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { showErrorScreen, showWebglError, CRASH_TEXT, MISSING_PART_TEXT, showCrashScreen } from './error-screen';

describe('showWebglError', () => {
  it('replaces the previous content with one alert that says WebGL is required', () => {
    const root = document.createElement('div');
    root.append(document.createElement('canvas'), document.createElement('span'));
    showWebglError(root);
    expect(root.children).toHaveLength(1);
    expect(root.querySelector('canvas')).toBeNull();
    const alert = root.firstElementChild as HTMLElement;
    expect(alert.getAttribute('role')).toBe('alert');
    expect(alert.querySelector('h1')?.textContent).toBe('WebGL is required');
    expect(alert.querySelector('p')?.textContent).toMatch(/hardware acceleration/);
  });

  it('has a way back to the menu and puts focus on the heading', () => {
    const root = document.createElement('div');
    document.body.append(root);
    showWebglError(root);
    expect(root.querySelector('a')?.getAttribute('href')).toBe('#main');
    expect(document.activeElement).toBe(root.querySelector('h1'));
    root.remove();
  });
});

describe('showErrorScreen for a code file that did not load', () => {
  // The words Chrome, Firefox, Safari and Vite use when a file of an older build is gone.
  it.each([
    'Failed to fetch dynamically imported module: assets/Arena-abc.js',
    'error loading dynamically imported module: assets/Arena-abc.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/roster-abc.css',
  ])('says it plainly and offers a page reload: %s', (message) => {
    const root = document.createElement('div');
    const reload = vi.fn();
    showErrorScreen(root, 'The battle could not start', message, '#main', reload);
    expect(root.querySelector('p')?.textContent).toBe('Part of the game did not load. Reload the page to fix it.');
    expect(root.textContent).not.toContain('assets/');
    const button = root.querySelector('button');
    expect(button?.textContent).toBe('Reload page');
    button?.click();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(root.querySelector('a')?.getAttribute('href')).toBe('#main');
  });

  it('keeps the browser message, which names the file, for a report: console and data-cause, not on screen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const root = document.createElement('div');
    const message = 'Failed to fetch dynamically imported module: assets/playtest-recorder-abc.js';
    showErrorScreen(root, 'The battle could not start', message);
    expect(warn).toHaveBeenCalledWith(`The battle could not start: ${message}`);
    expect(root.querySelector('[role="alert"]')?.getAttribute('data-cause')).toBe(message);
    expect(root.textContent).not.toContain('playtest-recorder');
    warn.mockClear();
    showErrorScreen(root, 'The battle could not start', 'boom');
    expect(warn).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.hasAttribute('data-cause')).toBe(false);
    warn.mockRestore();
  });

  it('offers no reload for any other error', () => {
    const root = document.createElement('div');
    showErrorScreen(root, 'The battle could not start', 'boom');
    expect(root.querySelector('button')).toBeNull();
  });
});

describe('showErrorScreen', () => {
  it('shows the title and message as text and links back to the main menu by default', () => {
    const root = document.createElement('div');
    root.append(document.createElement('p'));
    showErrorScreen(root, 'The battle could not start', 'boom');
    expect(root.children).toHaveLength(1);
    expect(root.querySelector('[role="alert"] h1')?.textContent).toBe('The battle could not start');
    expect(root.querySelector('p')?.textContent).toBe('boom');
    expect(root.querySelector('a')?.getAttribute('href')).toBe('#main');
  });

  it('moves focus from a removed element to the new heading', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const btn = document.createElement('button');
    root.append(btn);
    btn.focus();
    expect(document.activeElement).toBe(btn);
    showErrorScreen(root, 't', 'm');
    const h = root.querySelector('h1');
    expect(document.activeElement).toBe(h);
    expect(h?.tabIndex).toBe(-1);
    root.remove();
  });

  it('honours a custom back route', () => {
    const root = document.createElement('div');
    showErrorScreen(root, 't', 'm', '#garrison');
    expect(root.querySelector('a')?.getAttribute('href')).toBe('#garrison');
  });

  it('never interprets the message as HTML', () => {
    const root = document.createElement('div');
    showErrorScreen(root, '<b>x</b>', '<img src=x onerror=alert(1)>');
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('b')).toBeNull();
    expect(root.querySelector('p')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('while the browser is offline', () => {
  it('names the connection instead of only advising a reload', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const root = document.createElement('div');
    showErrorScreen(root, 'The battle could not start', 'Importing a module script failed.');
    expect(root.querySelector('p')?.textContent).toBe('Part of the game did not load. Your connection is down. Reload the page when it is back.');
    expect(root.querySelector('button')?.textContent).toBe('Reload page');
    vi.restoreAllMocks();
  });
});

describe('showCrashScreen', () => {
  it('shows plain words and keeps the browser message for a report only', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const root = document.createElement('div');
    showCrashScreen(root, 'The battle could not start', new TypeError("Cannot read properties of undefined (reading 'x')"));
    expect(root.querySelector('p')?.textContent).toBe(CRASH_TEXT);
    expect(root.textContent).not.toContain('Cannot read');
    expect(root.firstElementChild?.getAttribute('data-cause')).toBe("Cannot read properties of undefined (reading 'x')");
    expect(warn).toHaveBeenCalledWith("The battle could not start: Cannot read properties of undefined (reading 'x')");
  });
  it('still offers a reload for a code file that did not load', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const root = document.createElement('div');
    showCrashScreen(root, 'The battle could not start', new TypeError('Importing a module script failed.'));
    expect(root.textContent).toContain(MISSING_PART_TEXT);
    expect(root.querySelector('button')).not.toBeNull();
  });
});
