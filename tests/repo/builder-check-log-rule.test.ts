import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

const RULE = /check:builder > \.scratch\/[\w.-]+\.log 2>&1; echo rc=\$\? >> \.scratch\//;

describe('builder check guidance logs to a file, not tail', () => {
  for (const f of ['docs/TESTING.md', '.claude/agents/wp-implementer.md']) {
    it(`${f} says to redirect check:builder to a .scratch log with rc=$?`, () => {
      const text = readFileSync(join(repoRoot, f), 'utf8');
      expect(text).toMatch(RULE);
      expect(text).toMatch(/through `tail`/);
    });
  }
});
