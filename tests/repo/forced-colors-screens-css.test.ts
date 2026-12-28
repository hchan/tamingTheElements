import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';

// menus-at-big-zoom-and-forced-colours-1228: Windows high contrast and browser zoom must not hide text or state.
const base = readCssNoComments('src/ui/styles/main/01-base.css');
const chat = readCssNoComments('src/ui/styles/online-chat.css');
const tour = readCssNoComments('public/assets/css/tour-select.css');

/** The body of every `@media (forced-colors: active)` block, joined (nothing outside those blocks). */
function forced(css: string): string {
  const out: string[] = [];
  const opener = /@media \(forced-colors: active\) \{/g;
  for (let m = opener.exec(css); m; m = opener.exec(css)) {
    let depth = 1;
    let i = opener.lastIndex;
    for (; i < css.length && depth > 0; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    out.push(css.slice(opener.lastIndex, i - 1));
  }
  return out.join('\n');
}

describe('forced colours keep text and state visible', () => {
  it('every glyph is filled with the forced text colour (gold gradient headings were transparent)', () => {
    expect(forced(base)).toMatch(/(^|\n)\s*\*\s*\{[^}]*-webkit-text-fill-color:\s*currentcolor !important/i);
  });

  it('filled World Tour level and continue pips differ from empty ones', () => {
    const rule = /\.tsPips i\.on \{[^}]*\}/.exec(forced(tour))?.[0] ?? '';
    expect(rule).toContain('forced-color-adjust: none');
    expect(rule).toContain('background: CanvasText');
  });

  it('a pressed Mute opponent button is filled, not only tinted', () => {
    const rule = /\.chat-mute\[aria-pressed="true"\] \{[^}]*\}/.exec(forced(chat))?.[0] ?? '';
    expect(rule).toContain('forced-color-adjust: none');
    expect(rule).toContain('background: Highlight');
    expect(rule).toContain('color: HighlightText');
  });
});

describe('the World Tour stage card in a zoomed window', () => {
  it('scrolls when it is taller than the window, so Fight is never cut off', () => {
    const fit = readCssNoComments('public/assets/css/tour-stage-fit.css');
    const card = /#menu #tourStage\.tsGrim \{[^}]*\}/.exec(fit)?.[0] ?? '';
    expect(card).toContain('height: calc(100dvh - 20px)');
    expect(card).toContain('overflow-y: auto');
    expect(card).not.toMatch(/overflow(-y)?:\s*hidden/);
  });
});

describe('the online chat panel fits a zoomed window', () => {
  it('is capped to the window height above its own button, and scrolls', () => {
    const rule = /(^|\n)\.chat-panel \{[^}]*\}/.exec(chat)?.[0] ?? '';
    expect(rule).toMatch(/max-height:\s*calc\(100dvh - [^;]+\);/);
    expect(rule).toContain('overflow-y: auto');
  });

  it('shrinks the message log before the other controls', () => {
    expect(chat).toMatch(/(^|\n)\.chat-panel \{[^}]*display: flex;[^}]*flex-direction: column/);
    expect(chat).toMatch(/\.chat-panel > :not\(\.chat-log\) \{[^}]*flex-shrink: 0/);
  });
});
