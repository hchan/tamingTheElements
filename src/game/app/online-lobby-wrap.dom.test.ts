// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

// happy-dom has no layout, so pin the rules that let the panel wrap inside a narrow container (checked by screenshot at 260 px).
const loadCss = async (): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
    readFileSync: (path: string, encoding: 'utf8') => string;
  };
  return readFileSync('src/ui/styles/online-lobby.css', 'utf8');
};

const rule = (css: string, selector: string): string => {
  const out: string[] = [];
  for (let at = css.indexOf(`\n${selector} {`); at >= 0; at = css.indexOf(`\n${selector} {`, at + 1)) out.push(css.slice(at, css.indexOf('}', at)));
  expect(out, selector).not.toHaveLength(0);
  return out.join('\n');
};

describe('online lobby panel on a short window', () => {
  it('drops the intro line while the list is shown, so Back stays on a 1280x720 screen', async () => {
    const css = await loadCss();
    expect(css).toMatch(/@media \(max-height: 800px\) \{(?:[^{}]*\{[^{}]*\})*[^{}]*#menu \.onlineScreen:has\(\.onlineLobby\) > p\.onlineIntro \{\s*display: none;/);
  });
});

describe('online lobby panel in a narrow container', () => {
  it('lets a game row wrap instead of overflowing', async () => {
    expect(rule(await loadCss(), '#menu .onlineLobby .onlineLobbyRow')).toMatch(/flex-wrap:\s*wrap/);
  });
  it('lets the name shrink and wrap, and keeps Join at its own size', async () => {
    const css = await loadCss();
    expect(rule(css, '#menu .onlineLobby .onlineLobbyName')).toMatch(/min-width:\s*0/);
    expect(rule(css, '#menu .onlineLobby .onlineLobbyJoin')).toMatch(/flex:\s*0 0 auto/);
  });
  it('keeps the panel inside its container', async () => {
    const r = rule(await loadCss(), '#menu .onlineLobby');
    expect(r).toMatch(/max-width:\s*100%/);
    expect(r).toMatch(/min-width:\s*0/);
  });
});
