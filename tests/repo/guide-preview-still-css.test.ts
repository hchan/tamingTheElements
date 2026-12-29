import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';

/**
 * Reduce motion stops every CSS loop, so a Help weather preview shows each streak where it rests. A streak that waits outside
 * the box to fly in would leave the preview empty (sandstorm and gale were plain gradient bands).
 */
const css = readCssNoComments('src/ui/styles/guide.css');
const STILL = "html[data-reduce-motion='true'] ";

interface Rule {
  readonly selector: string;
  readonly body: string;
}

const rules: Rule[] = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, list, body]) =>
  (list ?? '').split(',').map((s) => ({ selector: s.trim().replace(/\s+/g, ' '), body: body ?? '' })),
);

/** The value of `prop` on a resting streak of weather `id` with Reduce motion on (later and reduce-motion rules win). */
function still(id: string, prop: 'left' | 'top'): string {
  const order = ['.guidePreview i', `.preview-${id} i`, `${STILL}.guidePreview i`, `${STILL}.preview-${id} i`];
  let value = '';
  for (const selector of order) {
    for (const r of rules.filter((x) => x.selector === selector)) {
      value = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(r.body)?.[1]?.trim() ?? value;
    }
  }
  return value;
}

/** Percent of the box for streak `n`; `auto` leaves it on the `bottom: 0` edge, inside. */
function percent(value: string, n: number): number {
  if (value === 'auto') return 0;
  const each = /^calc\(var\(--n, 0\) \* (\d+)%\)$/.exec(value)?.[1];
  if (each !== undefined) return n * Number(each);
  const fixed = /^(-?\d+)%$/.exec(value)?.[1];
  expect(fixed, `unreadable position "${value}"`).toBeDefined();
  return Number(fixed);
}

describe('Help weather previews with Reduce motion on', () => {
  it.each(['sun', 'rain', 'sandstorm', 'gale'])('rests every %s streak inside its box', (id) => {
    for (let n = 0; n < 6; n++) {
      for (const prop of ['left', 'top'] as const) {
        const at = percent(still(id, prop), n);
        expect(at, `${id} streak ${String(n)} ${prop}`).toBeGreaterThanOrEqual(0);
        expect(at, `${id} streak ${String(n)} ${prop}`).toBeLessThan(90);
      }
    }
  });
});
