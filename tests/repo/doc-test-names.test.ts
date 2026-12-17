import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
  .split('\n')
  .filter(Boolean);
const trackedSet = new Set(tracked);
const baseNames = new Set(tracked.map((f) => f.slice(f.lastIndexOf('/') + 1)));

/** Backticked `*.spec.ts` / `*.test.ts` names in a doc that match no tracked file (bare name or full path). */
const deadTestNames = (text: string): string[] =>
  [...new Set([...text.matchAll(/`([^`\s*<>{}]+\.(?:spec|test)\.ts)`/g)].map((m) => m[1] as string))].filter(
    (n) => !(n.includes('/') ? trackedSet.has(n) : baseNames.has(n)),
  );

// Not-yet-built plans may cite files that do not exist yet (docs/design/* is a subfolder, so not scanned).
const skipped = new Set(['WEBRTC-PLAN.md']);
const docs = readdirSync(resolve(root, 'docs')).filter((f) => f.endsWith('.md') && !skipped.has(f));

describe('docs cite only tracked test files', () => {
  it('finds a dead name (self-check)', () => {
    expect(deadTestNames('`nope-not-here.spec.ts` and `tests/repo/repo-map.test.ts`')).toEqual([
      'nope-not-here.spec.ts',
    ]);
  });

  it.each(docs)('docs/%s', (f) => {
    expect(deadTestNames(readFileSync(resolve(root, 'docs', f), 'utf8'))).toEqual([]);
  });
});
