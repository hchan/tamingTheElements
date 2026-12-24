import { describe, expect, it } from 'vitest';
import { readCssNoComments } from './css-source';

// Static twin of tests/e2e/min-text-shots.spec.ts (e2e-trophy-move-aura-pseudo3d-1223). The spec checks computed styles in a browser;
// the parts a stylesheet can pin are pinned here: the sub-labels are drawn from data-sub (content is not none), the first-run hint
// never resolves below 14 px at any window height, and every min-height media block keeps that floor. The font floors of the menu,
// Online and chat lines are in menu-sub-label-/online-screen-/chat-min-text-css.test.ts. Layout facts (fits its button, overlaps no
// control) need a browser and stay in the e2e spec.
const MIN_PX = 14;

/** Smallest px a font-size value can resolve to: clamp(min, pref, max) is at least min, max(a, b) at least the larger, plain px as is. */
function floorPx(value: string): number {
  const v = value.trim();
  const clamp = /^clamp\(\s*([\d.]+)px\s*,/.exec(v);
  if (clamp) return Number(clamp[1]);
  const max = /^max\((.+)\)$/.exec(v);
  if (max) return Math.max(...(max[1] ?? '').split(',').map((p) => floorPx(p)));
  const px = /^([\d.]+)px$/.exec(v);
  return px ? Number(px[1]) : 0;
}

describe('sub-labels are drawn from data-sub', () => {
  const rules: readonly [string, string, RegExp][] = [
    ['main menu', 'src/ui/styles/main/03-main-menu.css', /\.mainMenuList li button::after\s*\{([^}]*)\}/],
    ['online screen', 'src/ui/styles/online-screen.css', /button\.onlineBig::after\s*\{([^}]*)\}/],
  ];
  for (const [name, file, re] of rules) {
    it(`${name}: the ::after content is attr(data-sub), so a labelled button never computes content none`, () => {
      const m = re.exec(readCssNoComments(file));
      expect(m, name).not.toBeNull();
      expect(m?.[1]).toMatch(/content:\s*attr\(data-sub\)/);
    });
  }
});

describe('first-run hint font size', () => {
  const css = readCssNoComments('src/ui/styles/main/10-help-first-run.css');
  it('the base rule resolves to at least 14 px (16 px floor)', () => {
    const m = /\n\.firstRunHint\s*\{([^}]*)\}/.exec(css);
    const size = /font-size:\s*([^;]+);/.exec(m?.[1] ?? '')?.[1] ?? '';
    expect(floorPx(size), size).toBeGreaterThanOrEqual(MIN_PX);
  });
  it('every font-size declared in a .firstRunHint media rule is at least 14 px', () => {
    const blocks = [...css.matchAll(/@media\s*\(([^)]*)\)[^{]*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g)].filter((b) => (b[2] ?? '').includes('.firstRunHint'));
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    let sizes = 0;
    for (const [, cond = '', body = ''] of blocks) {
      for (const rule of body.matchAll(/(\.firstRunHint[^{]*)\{([^}]*)\}/g)) {
        const size = /font-size:\s*([^;]+);/.exec(rule[2] ?? '')?.[1];
        if (size === undefined) continue;
        sizes++;
        expect(floorPx(size), `${cond}: ${rule[1] ?? ''} ${size}`).toBeGreaterThanOrEqual(MIN_PX);
      }
    }
    expect(sizes).toBeGreaterThanOrEqual(2);
  });
  it('the short-landscape (max-height 500px) rule used at 900x500 sets exactly 14px', () => {
    const m = /@media\s*\(max-height:\s*500px\)\s*\{\s*\.firstRunHint\s*\{([^}]*)\}/.exec(css);
    expect(m?.[1]).toMatch(/font-size:\s*14px;/);
  });
});
