import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Open ideas (brainstorm, in-progress) carry `added: YYYY-MM-DD` in the front matter. */
const dir = resolve(import.meta.dirname, '../../ideas');

describe('ideas/ added date', () => {
  for (const folder of ['brainstorm', 'in-progress']) {
    it(`every ${folder} idea has an added: YYYY-MM-DD line`, () => {
      const files = readdirSync(resolve(dir, folder)).filter((f) => f.endsWith('.md'));
      // Guard: a moved path must not pass. Either queue may be empty; brainstorm/ is kept by its .gitkeep.
      if (folder === 'brainstorm') expect(existsSync(resolve(dir, folder))).toBe(true);
      const bad = files.filter((f) => !/^added: \d{4}-\d{2}-\d{2}$/m.test(readFileSync(resolve(dir, folder, f), 'utf8')));
      expect(bad).toEqual([]);
    });
  }
});
