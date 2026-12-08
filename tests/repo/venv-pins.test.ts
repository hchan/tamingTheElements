import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, '..', '..', 'tools', 'assets', 'venvs');

describe('art venv requirement pins', () => {
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.txt'))) {
    it(`${f} pins every package with ==`, () => {
      const lines = readFileSync(join(dir, f), 'utf8')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && !l.startsWith('-r '));
      const unpinned = lines.filter((l) => !/^[A-Za-z0-9_.-]+==[0-9][^\s]*$/.test(l));
      expect(unpinned).toEqual([]);
    });
  }
});
