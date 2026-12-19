import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

// Every src/, tools/, docs/ or ideas/ path, ?ff= flag and ADR number cited in docs/design/*.md must exist.
// delayed-hyper.md is owned by delayed-hyper-doc.test.ts.
const DIR = join(ROOT, 'docs/design');
const docs = readdirSync(DIR).filter((f) => f.endsWith('.md') && f !== 'delayed-hyper.md');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

const PATH_RE = /\b((?:src|tools|ideas|docs|tests)\/[A-Za-z0-9_./*-]+)/g;
// A citation is "planned" when marked "(planned)", "(new)" or introduced as "new [file] <path>".
const isPlanned = (text: string, start: number, end: number): boolean =>
  /^[.,;:)]*\s*\((planned|new)\)/.test(text.slice(end, end + 24)) || /\bnew (new )?(file )?$/.test(text.slice(Math.max(0, start - 14), start));

// Returns citations whose existence contradicts the doc: missing and not planned, or present and still called planned.
const badCitations = (text: string): string[] => {
  const bad: string[] = [];
  for (const m of text.matchAll(PATH_RE)) {
    const raw = m[1] as string;
    const p = raw.replace(/[.,;:)]+$/, '');
    if (p.includes('*')) continue; // globs are descriptive
    const start = m.index;
    const planned = isPlanned(text, start, start + p.length);
    const there = existsSync(join(ROOT, p));
    if (!there && !planned) bad.push(`missing: ${p}`);
    if (there && planned) bad.push(`built but called planned: ${p}`);
  }
  return bad;
};

const srcText = (): string => {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.ts')) out.push(readFileSync(join(ROOT, p), 'utf8'));
    }
  };
  walk('src');
  return out.join('\n');
};

describe('docs/design claims exist', () => {
  for (const f of docs) {
    const text = read(`docs/design/${f}`);

    it(`${f}: cited paths exist`, () => {
      expect(badCitations(text)).toEqual([]);
    });

    it(`${f}: cited ?ff= flags and ADR numbers exist`, () => {
      const flags = [...text.matchAll(/\?ff=([A-Za-z0-9_]+)/g)].map((m) => m[1] ?? '');
      if (flags.length > 0) {
        const src = srcText();
        for (const fl of flags) expect(src, `flag ${fl}`).toContain(fl);
      }
      const adrs = [...text.matchAll(/\bADR[- ]?(\d{1,4})\b/g)].map((m) => (m[1] ?? '').padStart(4, '0'));
      const adrFiles = existsSync(join(ROOT, 'docs/adr')) ? readdirSync(join(ROOT, 'docs/adr')) : [];
      for (const n of adrs) expect(adrFiles.some((a) => a.startsWith(n)), `ADR ${n}`).toBe(true);
    });
  }
});
