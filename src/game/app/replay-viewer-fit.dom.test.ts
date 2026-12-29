// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { flush } from './flow-kit';
import { h } from './replay-viewer-mocks-testkit';
import { host, mount, replayOf, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

const read = async (path: string): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
  return readFileSync(path, 'utf8');
};

/** The declarations of the rule with exactly this selector. */
const rule = (css: string, selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\n)\\s*${escaped} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
};

describe('replay viewer: the control bar hides no part of the fight', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('follows the height of the bar, also when it changes, and stops with the screen', () => {
    let changed: () => void = () => undefined;
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { changed = callback; }
      observe(el: Element): void { observed.push(el); }
      disconnect = disconnect;
    });
    const screen = mount();
    const root = host.querySelector<HTMLElement>('#replayViewer') as HTMLElement;
    const bar = root.querySelector<HTMLElement>('.replayBar') as HTMLElement;
    expect(observed).toEqual([bar]);

    for (const height of [149, 75]) {
      Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: height });
      changed();
      expect(root.style.getPropertyValue('--replay-bar-h')).toBe(`${String(height)}px`);
    }

    screen.unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it('has Phaser refit at once when the bar or the input columns change its box', async () => {
    let changed: () => void = () => undefined;
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { changed = callback; }
      observe(): void { return undefined; }
      disconnect(): void { return undefined; }
    });
    mount({ initial: () => replayOf() as never });
    await flush();
    const scale = { getParentBounds: vi.fn(() => true), refresh: vi.fn() };
    Object.assign(h.created[0] as object, { scale });

    changed();
    expect(scale.refresh).toHaveBeenCalledTimes(1);

    // The bar keeps its height here, so nothing else would tell Phaser before its own slow poll.
    $<HTMLButtonElement>('replayInputs').click();
    expect(scale.refresh).toHaveBeenCalledTimes(2);

    scale.getParentBounds.mockReturnValue(false);
    changed();
    expect(scale.refresh).toHaveBeenCalledTimes(2);
  });

  it('sizes the arena to end above the bar and to leave the input columns a band at each side', async () => {
    const css = await read('src/ui/styles/replay-share.css');
    expect(rule(css, '#replayViewer #game')).toContain('--arena-h: calc(var(--view-h) - var(--replay-bar-h, 0px));');
    expect(rule(css, '#replayViewer #game')).toContain('height: calc(var(--arena-h) * var(--canvas-fraction, 1));');
    expect(rule(css, '#replayViewer:has(#inputDisplay:not([hidden])) #game')).toContain('100vw - var(--safe-x) - 2 * 130px');
    expect(rule(css, '#replayViewer #inputDisplay .inputCol')).toContain('width: 122px;');
  });

  it('shows the input columns above the bar at any window height, also when the bar scrolls', async () => {
    const css = await read('src/ui/styles/replay-share.css');
    // Fixed, not absolute: the scrolling bar of a short window clips what sticks out of it, and "Inputs: on" showed nothing.
    expect(rule(css, '#replayViewer #inputDisplay')).toContain('position: fixed;');
    expect(rule(css, '#replayViewer #inputDisplay')).toContain('bottom: var(--replay-bar-h, 0px);');
    expect(css).not.toContain('min-height: 501px');
  });

  it('scrolls a copy or paste control clear of the bar, by keyboard and at the end of the page', async () => {
    const css = await read('src/ui/styles/replay-share.css');
    expect(rule(css, '#replayViewer .replayShare')).toContain('calc(var(--replay-bar-h, 9em) + 8px);');
    expect(rule(css, '#replayViewer:has(#inputDisplay:not([hidden])) .replayShare')).toContain('padding-inline: 130px;');
    expect(rule(css, '#replayViewer .replayShare > *')).toContain('scroll-margin-bottom: var(--replay-bar-h, 0px);');
  });

  it('spaces the paste box from the buttons beside it', async () => {
    const css = await read('src/ui/styles/replay-share.css');
    expect(rule(css, '#replayViewer .replayShare')).toContain('display: flex;');
    expect(rule(css, '#replayViewer .replayShare')).toContain('gap: 8px;');
  });

  it('shares a window over 500px high between the arena, the copy and paste row and the bar, so nothing scrolls', async () => {
    const css = await read('src/ui/styles/replay-share.css');
    const tall = css.slice(css.indexOf('@media not all and (max-height: 500px)'));
    expect(tall).toMatch(/^@media/);
    expect(tall).toMatch(/#replayViewer \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*height: calc\(100dvh - var\(--notice-h, 0px\)\);/);
    expect(tall).toMatch(/#replayViewer #game \{[^}]*flex: var\(--canvas-fraction, 1\) 1 0;[^}]*min-height: 0;/);
    // The room kept below the row for a bar floating over it would be scrolled to again.
    expect(tall).toMatch(/\.replayShare \{[^}]*margin-top: 0;[^}]*padding-block: 4px;/);
    // In the page, not floating over its foot, and at the foot also with no replay open.
    expect(tall).toMatch(/#replayViewer \.replayBar \{[^}]*position: relative;[^}]*margin-top: auto;/);
  });
});
