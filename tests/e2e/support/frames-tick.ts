import type { Page } from '@playwright/test';

/** Arena hook methods that only read; every other function on `arena` counts as a mutation (a step, grant, place, ...). */
const READERS = 'statusFx|terrain|characters|defence|viewsReady|rounds|state|snapshot|hash';

/**
 * Two animation frames, but skipped when nothing happened since the last `framesOnTick` wait on this page: no arena
 * call other than a reader and an unchanged `arena.tick`. A step, grant or place always costs the wait, so the paint
 * a test depends on still happens; only a repeated wait with nothing in between is dropped (each costs 0.25-0.5 s
 * under SwiftShader). The first call on a page always waits. Keep plain `frames` where a DOM or CSS change must paint.
 */
export const framesOnTick = (page: Page): Promise<unknown> =>
  page.evaluate(`(() => {
    const w = window;
    const a = w.__TTE__ && w.__TTE__.arena;
    if (!a) return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (!w.__tteFramesPatched || w.__tteFramesPatched !== a) {
      w.__tteFramesPatched = a;
      const readers = /^(${READERS})$/;
      for (const k of Object.keys(a)) {
        const f = a[k];
        if (typeof f !== 'function' || readers.test(k)) continue;
        a[k] = function (...args) { w.__tteFramesDirty = true; return f.apply(this, args); };
      }
    }
    if (!w.__tteFramesDirty && w.__tteFramesTick === a.tick) return Promise.resolve();
    w.__tteFramesDirty = false;
    w.__tteFramesTick = a.tick;
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
