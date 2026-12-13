import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 60_000 });
const count = (text: string, name: string): number => text.match(new RegExp(`\\b${name}\\b`, 'g'))?.length ?? 0;

describe('no dead exported types', () => {
  it('every exported type/interface in src/game, src/ui, src/testing is referenced', () => {
    const files = git('ls-files', 'src/game', 'src/ui', 'src/testing')
      .split('\n')
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const all = git('ls-files', 'src', 'tests', 'tools').split('\n').filter((f) => /\.(m?[jt]sx?|cjs)$/.test(f));
    const texts = new Map(all.map((f) => [f, readFileSync(`${repoRoot}/${f}`, 'utf8')]));
    const dead: string[] = [];
    for (const f of files) {
      const own = texts.get(f) ?? '';
      for (const m of own.matchAll(/^export (?:type|interface) (\w+)/gm)) {
        const name = m[1] as string;
        const usedElsewhere = [...texts].some(([g, t]) => g !== f && count(t, name) > 0);
        if (!usedElsewhere && count(own, name) < 2) dead.push(`${f}: ${name}`);
      }
    }
    expect(dead, 'unreferenced exported types; delete them').toEqual([]);
  });
});
