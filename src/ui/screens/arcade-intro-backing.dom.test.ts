// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

/** team-select-and-tag-text-overlap-1227: the line under "Versus" stays put over the scrolling picker, so its backing must span the page. */
afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-high-contrast');
});

/** The computed style of the intro line with the sheets that style it, in the order the page loads them. */
async function intro(highContrast: boolean): Promise<CSSStyleDeclaration> {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (path: string, encoding: 'utf8') => string };
  const read = (path: string): string => readFileSync(`src/ui/styles/${path}`, 'utf8');
  const main = read('main.css').replace(/@import '\.\/(.+?)';/g, (_line, path: string) => read(path));
  for (const css of [main, read('vs-montage.css')]) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
  }
  if (highContrast) document.documentElement.setAttribute('data-high-contrast', 'true');
  document.body.innerHTML = '<div id="menu"><div class="menuPage" id="arcadePick" data-splash="hero"><h1 class="heading">Versus</h1><p class="heroHint" id="arcadeIntro">Two players</p></div></div>';
  return getComputedStyle(document.getElementById('arcadeIntro') as HTMLElement);
}

describe('Versus intro line backing', () => {
  it('spans the page with an opaque strip, over the hero splash art', async () => {
    const style = await intro(false);
    expect(style.alignSelf).toBe('stretch');
    expect(style.background || style.backgroundColor).toBe('rgb(28 24 62)');
    expect(style.textAlign).toBe('center');
  });

  it('is a black strip in high contrast', async () => {
    const style = await intro(true);
    expect(style.alignSelf).toBe('stretch');
    expect(style.background || style.backgroundColor).toBe('#000');
  });
});
