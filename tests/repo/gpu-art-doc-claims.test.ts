import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/GPU-ART.md names pnpm scripts (also as `pnpm gpu:a|b|c`) and repo paths; each must exist.
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');

function claimedScripts(doc: string): string[] {
  const out = new Set<string>();
  for (const m of doc.matchAll(/pnpm ([a-z][\w:-]*(?:\|[a-z][\w-]*)*)/g)) {
    const [first = '', ...rest] = (m[1] as string).split('|');
    const prefix = first.includes(':') ? `${first.split(':')[0] ?? ''}:` : '';
    out.add(first);
    for (const r of rest) out.add(`${prefix}${r}`);
  }
  return [...out];
}

describe('docs/GPU-ART.md claims', () => {
  const doc = read('docs/GPU-ART.md');

  it('every pnpm script it names is in package.json', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    const names = claimedScripts(doc);
    expect(names).toContain('gpu:submit');
    expect(names.filter((n) => !(n in scripts))).toEqual([]);
  });

  it('every .claude or tools path it names exists', () => {
    const paths = [...new Set(doc.match(/(?:\.claude|tools)\/[\w./-]+\.\w+/g) ?? [])];
    expect(paths).toContain('.claude/rules/gpu-pc.md');
    expect(paths.filter((p) => !existsSync(resolve(root, p)))).toEqual([]);
  });
});
