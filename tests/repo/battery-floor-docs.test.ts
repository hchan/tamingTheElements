import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BATTERY_FLOOR_PCT } from '../../tools/ci/pool-battery';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('battery floor docs match tools/ci/pool-battery.ts', () => {
  for (const file of ['.claude/rules/coordinator-loop.md', 'docs/OPTIMISTIC-CI.md']) {
    it(`${file} states the launch floor`, () => {
      const text = read(file).split('\n').filter((l) => /battery/i.test(l)).join('\n');
      expect(text).toMatch(new RegExp(`${String(BATTERY_FLOOR_PCT)} ?%`));
      expect(text).not.toMatch(/\b10 ?%/);
    });
  }
});
