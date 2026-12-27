import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

/** The pause dialog is mounted outside `#app`, so it has to apply Settings > Display > Size itself and still fit a short window. */
const base = readCssNoComments('src/ui/styles/main/01-base.css');
const menu = readCssNoComments('src/ui/styles/main/02-menu-controls.css');
const block = (selector: string): string => new RegExp(`^\\${selector} \\{([^}]*)\\}`, 'm').exec(menu)?.[1] ?? '';

describe('pause dialog size', () => {
  it('takes the same font size as the menus, Size setting included', () => {
    const app = /--app-font: ([^;]+);/.exec(base)?.[1];
    expect(app).toContain('var(--ui-scale)');
    expect(block('.pauseBackdrop')).toContain(`font-size: ${String(app)};`);
  });

  it('never grows past the window: it scrolls instead', () => {
    const dialog = block('.pauseDialog');
    expect(dialog).toContain('max-height: calc(100dvh - 16px);');
    expect(dialog).toContain('overflow-y: auto;');
    expect(dialog).toContain('box-sizing: border-box;');
  });
});
