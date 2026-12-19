import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const audit = read('docs/CC-ANIMATION-AUDIT.md');
const refs = read('docs/ART-REFERENCES.md');

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = resolve(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const srcFiles = walk(resolve(root, 'src'));
const srcText = srcFiles.map((f) => readFileSync(f, 'utf8')).join('\n');

describe('docs/CC-ANIMATION-AUDIT.md claims', () => {
  const idea = /\(\.\.\/(ideas\/[\w./-]+\.md)\)/.exec(audit)?.[1] ?? '';
  it('links an idea file that exists', () => {
    expect(idea).not.toBe('');
    expect(existsSync(resolve(root, idea))).toBe(true);
  });

  it('every cited src/ path and bare source file name exists', () => {
    const names = new Set([...audit.matchAll(/`((?:src\/)?[\w./-]+\.ts)`/g)].map((m) => m[1] as string));
    const missing = [...names].filter((n) =>
      n.startsWith('src/') ? !existsSync(resolve(root, n)) : !srcFiles.some((f) => f.endsWith(`/${n}`)),
    );
    expect(missing).toEqual([]);
  });

  it('every cited identifier exists in src', () => {
    const ids = new Set<string>();
    for (const m of audit.matchAll(/`([A-Za-z_]\w*)(?:\[\d+\])?`/g)) {
      const id = m[1] as string;
      if (/^(?:[A-Z][A-Z0-9_]{3,}|[a-z]+[A-Z]\w*)$/.test(id) || /^draw[A-Z]/.test(id)) ids.add(id);
    }
    const missing = [...ids].filter((i) => !new RegExp(`\\b${i}\\b`).test(srcText));
    expect(missing).toEqual([]);
  });

  it('status names in the table appear in the sim status systems', () => {
    const rows = [...audit.matchAll(/^\| (\d+) \| (\w+)/gm)].map((m) => m[2] as string);
    expect(rows.length).toBeGreaterThan(15);
    const sim = srcFiles
      .filter((f) => f.includes('/sim/systems/'))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    expect(rows.filter((n) => !new RegExp(`\\b${n}\\b`, 'i').test(sim))).toEqual([]);
  });
});

describe('docs/ART-REFERENCES.md claims', () => {
  it('cited repo docs, python helpers and symbols exist', () => {
    const docs = [...refs.matchAll(/`(docs\/[\w.-]+\.md)`/g)].map((m) => m[1] as string);
    expect(docs.filter((d) => !existsSync(resolve(root, d)))).toEqual([]);
    const palette = read('tools/assets/rig-gen/palette.py');
    for (const s of ['def ramp', 'def hue_shift', 'ELEMENT_RAMPS']) expect(palette).toContain(s);
    expect(read('tools/assets/rig-gen/pax.py')).toContain('E.ramp');
  });

  it('every tools/ or public/ path (backticked or not) exists', () => {
    const found = refs.match(/\b(?:tools|public)\/[\w./-]*[\w/]/g) ?? [];
    expect([...new Set(found)].filter((p) => !existsSync(resolve(root, p)))).toEqual([]);
  });

  it('the cited idea file exists', () => {
    const slug = /ideas\/done\/([\w-]+)\.md/.exec(refs)?.[1] ?? '';
    expect(slug).not.toBe('');
    expect(existsSync(resolve(root, `ideas/done/${slug}.md`))).toBe(true);
  });
});
