import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

const dir = resolve(root, 'docs/adr');
const adrs = readdirSync(dir).filter((f) => /^\d{4}-.*\.md$/.test(f));
const scripts = (
  JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  }
).scripts;

/** Backticked spans of an ADR, minus lines that mark a path as removed (ADR text is historical). */
const spans = (f: string): string[] =>
  readFileSync(resolve(dir, f), 'utf8')
    .split('\n')
    .filter((l) => !/\b(removed|retired)\b/i.test(l))
    .flatMap((l) => [...l.matchAll(/`([^`]+)`/g)].map((m) => m[1] as string));

const cited = (f: string): string[] =>
  spans(f)
    .map((s) => s.split(/\s+/)[0] as string)
    .filter((s) => /^(src|tools|tests|docs)\//.test(s));

const citedScripts = (f: string): string[] =>
  spans(f).flatMap((s) => {
    const m = /^pnpm (?:run )?([\w:-]+)/.exec(s);
    return m ? [m[1] as string] : [];
  });

describe('ADR cited paths', () => {
  it.each(adrs)('%s: cited src/tools/tests/docs paths exist', (f) => {
    for (const p of cited(f)) {
      expect(existsSync(resolve(root, p)), `${f} cites ${p}`).toBe(true);
    }
  });

  it.each(adrs)('%s: cited pnpm scripts exist', (f) => {
    for (const s of citedScripts(f)) {
      expect(scripts[s], `${f} cites pnpm ${s}`).toBeDefined();
    }
  });
});
