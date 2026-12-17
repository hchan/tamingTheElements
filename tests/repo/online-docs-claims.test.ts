import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DOCS = ['docs/ONLINE-CLIENT.md', 'docs/ONLINE-LIVE-LOBBY-RUNBOOK.md'];
const text = (rel: string): string => readFileSync(`${ROOT}${rel}`, 'utf8');
const files = execFileSync('git', ['ls-files', 'src', 'tools', 'tests'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
  .split('\n')
  .filter(Boolean);
const corpus = files
  .filter((f) => /\.(ts|tsx|json)$/.test(f))
  .map((f) => readFileSync(`${ROOT}${f}`, 'utf8'))
  .join('\n');
const scripts = (JSON.parse(text('package.json')) as { scripts: Record<string, string> }).scripts;

function ticks(rel: string): string[] {
  return [...text(rel).matchAll(/`([^`\n]+)`/g)].map((m) => m[1] ?? '');
}

describe.each(DOCS)('%s claims', (doc) => {
  const toks = ticks(doc);

  it('cited src/tools paths exist', () => {
    const paths = toks.flatMap((t) => t.match(/\b(?:src|tools)\/[\w./-]+\.\w+/g) ?? []);
    expect(paths.filter((p) => !existsSync(`${ROOT}${p}`))).toEqual([]);
  });

  it('cited bare file names exist in the repo', () => {
    const names = toks.filter((t) => /^[\w.-]+\.(?:ts|tsx)$/.test(t));
    const missing = names.filter((n) => !files.some((f) => f.endsWith(`/${n}`)));
    expect(missing).toEqual([]);
  });

  it('cited pnpm scripts exist', () => {
    const used = toks.flatMap((t) => [...t.matchAll(/\bpnpm ([\w:-]+)/g)].map((m) => m[1] ?? ''));
    expect(used.filter((s) => !(s in scripts) && !['exec', 'build', 'test'].includes(s))).toEqual([]);
  });

  it('frame and constant names in prose exist in code', () => {
    const names = new Set(text(doc).match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g) ?? []);
    expect([...names].filter((n) => !new RegExp(`\\b${n}\\b`).test(corpus))).toEqual([]);
  });

  it('cited command flags exist in the tool source', () => {
    const flags = toks.flatMap((t) => t.match(/(?<![\w-])--[a-z][\w-]*/g) ?? []);
    const tool = text('tools/live-match.ts');
    expect(flags.filter((f) => !tool.includes(f))).toEqual([]);
  });

  it('cited identifiers exist in code', () => {
    const ids = toks.flatMap((t) => {
      const call = /^([A-Za-z_]\w*)\(.*\)$/.exec(t);
      if (call) return [call[1] ?? ''];
      if (/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(t)) return [t];
      if (/^[a-z]+[A-Z]\w*$/.test(t) || /^[A-Z][a-z]+(?:[A-Z][a-z]+)+$/.test(t)) return [t];
      return [];
    });
    expect(ids.filter((i) => !new RegExp(`\\b${i}\\b`).test(corpus))).toEqual([]);
  });
});
