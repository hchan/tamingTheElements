import { existsSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/sim/fun-report';

let errors: string[];

beforeEach(() => {
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.join(' ')));
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('fun:report main() integer flag handling', () => {
  const cases: [string[], string][] = [
    [['--seeds', 'abc'], '--seeds'],
    [['--seeds', '0'], '--seeds'],
    [['--level', 'x'], '--level'],
    [['--seed', '1.5'], '--seed'],
  ];
  for (const [argv, flag] of cases) {
    it(`rejects ${argv.join(' ')} with exit 2 naming ${flag}`, () => {
      const before = existsSync('out/fun-report.json') ? statSync('out/fun-report.json').mtimeMs : 0;
      expect(main(argv)).toBe(2);
      expect(errors.some((e) => e.includes(flag))).toBe(true);
      const after = existsSync('out/fun-report.json') ? statSync('out/fun-report.json').mtimeMs : 0;
      expect(after).toBe(before);
    });
  }
});
