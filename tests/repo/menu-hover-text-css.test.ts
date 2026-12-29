import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The legacy link hover (`.clickable:hover`) paints dark red text on a pale fill. A button that keeps its own dark fill on hover
// must say white itself, or the mouse makes its words unreadable.
const rule = (file: string, selector: string): string => {
  const css = readFileSync(file, 'utf8');
  const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, sel = '']) => sel.split(',').some((s) => s.trim().endsWith(selector)));
  return found?.[2] ?? '';
};

describe('dark buttons keep light words under the mouse', () => {
  it.each([
    ['src/ui/styles/main/03-main-menu.css', '.mainMenuList li button.clickable:hover'],
    ['src/ui/styles/help.css', '#menu .helpLinks a.menuButton:hover'],
  ])('%s', (file, selector) => {
    expect(rule(file, selector)).toMatch(/(^|[\s;])color:\s*#fff;/);
  });
});
