// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { REPO_URL, aboutScreen } from './about';

afterEach(() => {
  document.body.replaceChildren();
});

describe('aboutScreen', () => {
  it('heading is present with text (its fill colour is pinned in tests/repo/screen-backdrop-heading-fill.test.ts; jsdom has no css)', () => {
    const container = document.createElement('div');
    aboutScreen().mount(container);
    expect(container.querySelector('h1.heading')?.textContent.trim()).toBe('About');
  });
  it('mounts the page with heading, safe external link, version and a Back link', () => {
    const container = document.createElement('div');
    document.body.append(container);
    aboutScreen().mount(container);
    expect(container.querySelector('h1')?.textContent).toBe('About');
    const link = container.querySelector<HTMLAnchorElement>('a.contactLink');
    expect(link?.getAttribute('href')).toBe(REPO_URL);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(container.querySelector('#aboutVersion')?.textContent).toMatch(/^v/);
    expect(container.querySelector('a.menuLink')?.getAttribute('href')).toBe('#main');
    expect(container.innerHTML).not.toMatch(/mailto:/i);
  });
  it('labels the new-tab link and lists credits as a list', () => {
    const container = document.createElement('div');
    aboutScreen().mount(container);
    expect(container.querySelector('a.contactLink')?.getAttribute('aria-label')).toMatch(/opens in a new tab/);
    expect(container.querySelectorAll('ul.creditsList > li').length).toBeGreaterThan(1);
  });
  it('names the scrolling box, which Firefox makes a Tab stop', () => {
    const container = document.createElement('div');
    aboutScreen().mount(container);
    const box = container.querySelector('.aboutPanel');
    expect(box?.getAttribute('role')).toBe('region');
    expect(box?.getAttribute('aria-label')).toBe('About the game');
    // No tabindex=-1: that would take away keyboard scrolling of the box.
    expect(box?.hasAttribute('tabindex')).toBe(false);
  });
  it('unmount removes everything and is safe to repeat', () => {
    const container = document.createElement('div');
    const screen = aboutScreen();
    screen.mount(container);
    screen.unmount();
    expect(container.childElementCount).toBe(0);
    expect(() => {
      screen.unmount();
    }).not.toThrow();
  });
});
