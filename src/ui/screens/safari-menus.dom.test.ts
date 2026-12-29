// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { helpScreen } from './help';

// happy-dom lays nothing out, so these pin the structure and the rules WebKit needs (firefox-safari-menus-1229).
async function readStyle(...path: string[]): Promise<string> {
  // The specifier is a variable so the browser tsconfig never needs @types/node.
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
    readFileSync: (path: string, encoding: 'utf8') => string;
  };
  return readFileSync(['src/ui/styles', ...path].join('/'), 'utf8');
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('menus in Safari', () => {
  it('keeps How to fight above the Help columns instead of spanning them', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    helpScreen().mount(root);
    const cols = root.querySelector('.helpColumns');
    expect(cols?.querySelector('section.helpLessons')).toBeNull();
    expect(cols?.previousElementSibling?.classList.contains('helpLessons')).toBe(true);
    expect(await readStyle('help.css')).not.toMatch(/column-span:\s*all/);
  });

  it('drops the native look on the volume slider so the yellow knob is drawn', async () => {
    const css = await readStyle('main', '16-settings-sections.css');
    expect(css).toMatch(/input\[type='range'\] \{[^}]*-webkit-appearance: none;/);
  });
});
