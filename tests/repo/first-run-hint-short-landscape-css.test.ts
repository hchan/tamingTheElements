import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/ui/styles/main/10-help-first-run.css', 'utf8');

describe('first-run hint in short landscape windows', () => {
  it('keeps the card text at or above the 14px floor at max-height 500px', () => {
    const start = css.indexOf('@media (max-height: 500px)');
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf('\n}\n', start));
    const m = /\.firstRunHint\s*\{[^}]*font-size:\s*(\d+(?:\.\d+)?)px/.exec(block);
    expect(m).not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(14);
  });
});
