// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
});

/** The two sheets that style the intro line, in the order the page loads them: main.css first, then the screen's own. */
async function intro(width: number, height: number): Promise<string> {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (path: string, encoding: 'utf8') => string };
  (window as unknown as { happyDOM: { setViewport(v: { width: number; height: number }): void } }).happyDOM.setViewport({ width, height });
  const read = (path: string): string => readFileSync(`src/ui/styles/${path}`, 'utf8');
  const main = read('main.css').replace(/@import '\.\/(.+?)';/g, (_line, path: string) => read(path));
  for (const css of [main, read('tour-pick.css')]) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
  }
  document.body.innerHTML = '<div id="menu"><div id="tourPick"><p class="tourIntro">Intro</p></div></div>';
  return getComputedStyle(document.querySelector('.tourIntro') as HTMLElement).display;
}

describe('World Tour picker intro line', () => {
  it('steps aside at a 720p desktop window, so the hero panel is in view', async () => {
    expect(await intro(1280, 720)).toBe('none');
  });

  it('shows in a taller window', async () => {
    expect(await intro(1920, 1080)).toBe('block');
  });
});
