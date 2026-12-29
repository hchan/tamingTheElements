// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyIndexMock, phaserConfigMock, webglMock } from './replay-viewer-mocks-testkit';

vi.mock('../boot/webgl-check', () => webglMock());
vi.mock('../boot/phaser-config', () => phaserConfigMock());
vi.mock('@core/lazy-index', () => lazyIndexMock());

import { host, mount, useViewerHarness } from './replay-viewer-testkit';

useViewerHarness();

const css = readFileSync('src/ui/styles/replay-share.css', 'utf8');

/** The declarations of the rule with exactly this selector. */
const rule = (selector: string): string => {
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

  it('sizes the arena to end above the bar and to leave the input columns a band at each side', () => {
    expect(rule('#replayViewer #game')).toContain('--arena-h: calc(var(--view-h) - var(--replay-bar-h, 0px));');
    expect(rule('#replayViewer #game')).toContain('height: calc(var(--arena-h) * var(--canvas-fraction, 1));');
    expect(rule('#replayViewer:has(#inputDisplay:not([hidden])) #game')).toContain('100vw - var(--safe-x) - 2 * 130px');
    expect(rule('#replayViewer #inputDisplay .inputCol')).toContain('width: 122px;');
  });

  it('spaces the paste box from the buttons beside it', () => {
    expect(rule('#replayViewer .replayShare')).toContain('display: flex;');
    expect(rule('#replayViewer .replayShare')).toContain('gap: 8px;');
  });
});
