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
  it('focuses the h1 on mount (tabindex -1) and drops focus on unmount', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const screen = aboutScreen();
    screen.mount(container);
    const h1 = container.querySelector('h1');
    expect(h1?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(h1);
    screen.unmount();
    expect(document.activeElement).toBe(document.body);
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
