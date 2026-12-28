import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';
const css = readCssNoComments('src/ui/styles/main/22-online-live.css');

const PANEL = '#menu .menuPage.onlineQuick.onlineLive.panelOpen >';

function bodyOf(selector: string): string {
  // The rule for this selector alone, not the grouped rule that happens to end with it.
  const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => (m[1] ?? '').trim() === selector);
  expect(rule, selector).toBeDefined();
  return rule?.[2] ?? '';
}

/** The em and px added under `--panel-drop` in a panel item's `top`. */
function offset(selector: string): { em: number; px: number } {
  const tail = /top:\s*calc\([^;]*var\(--panel-drop\)([^;]*)\);/.exec(bodyOf(selector))?.[1];
  expect(tail, selector).toBeDefined();
  const sum = (unit: string): number => [...(tail ?? '').matchAll(new RegExp(`\\+\\s*([\\d.]+)${unit}`, 'g'))].reduce((n, m) => n + Number(m[1]), 0);
  return { em: sum('em'), px: sum('px') };
}

// The panel items are absolutely placed and the status line wraps ("Your opponent switched tabs; waiting for them."), so nothing may
// sit under it: Leave covered its second line (screenshot 2026-12-24). No layout engine here, so the offsets are pinned.
describe('online match panel: the status line is last, so no message length is covered', () => {
  it('puts Leave under the link line and the status line under Leave', () => {
    const link = offset(`${PANEL} #quickLink.onlineChip`);
    const leave = offset(`${PANEL} #quickLeave`);
    const status = offset(`${PANEL} #quickStatus`);
    const leaveHeight = Number(/min-height:\s*(\d+)px/.exec(bodyOf(`${PANEL} #quickLeave`))?.[1]);
    expect(link).toEqual({ em: 0, px: 0 });
    expect(leave.em).toBeGreaterThanOrEqual(2);
    expect(status.em).toBeGreaterThanOrEqual(leave.em);
    expect(status.px).toBeGreaterThanOrEqual(leave.px + leaveHeight);
  });

  it('shows the status line with the menu closed too, in the free place under the top bars, and never catches a click', () => {
    const LIVE = '#menu .menuPage.onlineQuick.onlineLive >';
    expect(bodyOf(`${LIVE} #quickStatus`)).toMatch(/display:\s*block/);
    expect(offset(`${LIVE} #quickStatus`)).toEqual({ em: 0, px: 0 });
    expect(bodyOf(`${LIVE} #quickStatus`)).toMatch(/pointer-events:\s*none/);
    // `[hidden]` must beat the rule above, in whichever group it sits.
    expect(css).toMatch(/onlineLive > #quickStatus\[hidden\][^{}]*\{\s*display:\s*none/);
  });
});
