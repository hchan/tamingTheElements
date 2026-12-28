import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ratio } from './helpers/contrast';

// qa-r119 N1: the first-fight card must stay readable over the floor: solid backing, >= 7:1 text, >= 16px at 720p.
const css = readFileSync(resolve(__dirname, '../../src/ui/styles/main/10-help-first-run.css'), 'utf8');
const block = css.slice(css.indexOf('.firstRunHint {'), css.indexOf('.firstRunWait {'));

describe('first-run card CSS', () => {
  it('has a solid backing and at least 7:1 text contrast', () => {
    const bg = /background:\s*(#[0-9a-f]{6})\s*;/i.exec(block)?.[1];
    const fg = /color:\s*(#[0-9a-f]{6})\s*;/i.exec(block)?.[1];
    expect(bg).toBe('#0e0c20');
    expect(fg).toBe('#f6efe2');
    expect(ratio(bg ?? '#000000', fg ?? '#000000')).toBeGreaterThanOrEqual(7);
  });
  it('is at least 16px at base and in the strip', () => {
    expect(/font-size:\s*clamp\(16px/.test(block)).toBe(true);
    // The strip sets no size of its own: it keeps the base clamp (16px at 720p, 21px at 1440p).
    const start = css.indexOf('@media (min-height: 501px) {');
    expect(start).toBeGreaterThan(-1);
    const strip = css.slice(start, css.indexOf('@media (max-height: 500px)', start));
    expect(strip).not.toMatch(/font-size:/);
  });
});
