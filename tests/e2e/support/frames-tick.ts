import type { Page } from '@playwright/test';

/**
 * Two animation frames, but only when the sim tick moved since the last `framesOnTick` wait on this page.
 * The arena views redraw from `arena.tick`, which changes only on a step, so a second wait with no step between
 * paints nothing new (each wait costs 0.25-0.5 s under SwiftShader). The first call on a page always waits.
 * Use it where the wait follows a step or a state grant; keep `frames` where the DOM or a CSS change must paint.
 */
export const framesOnTick = (page: Page): Promise<unknown> =>
  page.evaluate(`(() => {
    const a = window.__TTE__ && window.__TTE__.arena;
    const tick = a ? a.tick : undefined;
    if (tick !== undefined && window.__tteFramesTick === tick) return Promise.resolve();
    window.__tteFramesTick = tick;
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
