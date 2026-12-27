import { describe, expect, it } from 'vitest';

import { readCssNoComments, readMainCss } from './css-source';
const css = readCssNoComments('src/ui/styles/main/22-online-live.css');

function sizeOf(selector: string): string | undefined {
  const i = css.indexOf(selector);
  expect(i, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', i), css.indexOf('}', i));
  return /font-size:\s*([^;]+);/.exec(body)?.[1];
}

describe('online live store notice text stays at least 14 px on desktop', () => {
  it('floors the pinned store notice card', () => {
    expect(sizeOf('body:has(#menu .menuPage.onlineQuick.onlineEnded > #game:not(:empty)) #storeNotice')).toBe('max(14px, 12px)');
  });
});

describe('a storage notice never covers a running online match', () => {
  it('is hidden while the match is live', () => {
    const i = css.indexOf('body:has(#menu .menuPage.onlineQuick.onlineLive) #storeNotice {');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i))).toContain('display: none;');
  });
});

describe('dead WebRTC online CSS stays removed', () => {
  it('has no onlineStrip, #onlineStatus or #onlineShare selectors', () => {
    const all = readMainCss();
    for (const dead of ['onlineStrip', '#onlineStatus', '#onlineShare']) expect(all, dead).not.toContain(dead);
  });
});
