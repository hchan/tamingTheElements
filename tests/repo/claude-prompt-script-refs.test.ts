import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Agents follow `pnpm <script>` and `tools/...` refs in skills, agent prompts and the tick prompt.
 * docs-pnpm-scripts.test.ts covers README, CLAUDE.md, docs and .claude/rules; this covers the rest of .claude.
 * The pnpm extraction and skip logic mirrors that test.
 */
import { repoRoot as root } from './helpers/repo-root';
const BUILTINS = new Set(['exec', 'install', 'add', 'run', 'dlx', 'test', 'version', 'in', 'i', 'pack', 'audit', 'is', 'pinned']);

/** Returns `file:line: ref` for each stale `pnpm <script>` or missing `tools/` path in `text`. */
export function findStaleRefs(file: string, text: string, scripts: Set<string>, pathExists: (p: string) => boolean): string[] {
  const stale: string[] = [];
  text.split('\n').forEach((lineText, i) => {
    const where = `${file}:${String(i + 1)}`;
    for (const m of lineText.matchAll(/\bpnpm (?:-s )?([a-z][a-z0-9-]*(?::[a-z0-9-]+)*)((?:\|[a-z][a-z0-9-]*)*)(:\*)?/g)) {
      const name = m[1] ?? '';
      if (BUILTINS.has(name) || m[3]) continue; // `pnpm gpu:*` is a family wildcard
      const names = [name];
      const prefix = name.includes(':') ? name.slice(0, name.indexOf(':') + 1) : '';
      for (const alt of (m[2] ?? '').split('|').filter(Boolean)) names.push(prefix + alt);
      for (const n of names) if (!scripts.has(n)) stale.push(`${where}: pnpm ${n}`);
    }
    for (const m of lineText.matchAll(/(?<![\w./-])tools\/[A-Za-z0-9_./*-]*[A-Za-z0-9_]/g)) {
      const ref = m[0];
      if (ref.includes('*')) continue; // glob, not a path
      if (!pathExists(ref)) stale.push(`${where}: ${ref}`);
    }
  });
  return stale;
}

const trackedPromptFiles = (): string[] =>
  execFileSync('git', ['ls-files', '--', '.claude/skills', '.claude/agents', '.claude/tick-prompt.md'], { cwd: root, encoding: 'utf8', timeout: 60_000 })
    .split('\n')
    .filter((f) => f.endsWith('.md') && !f.startsWith('.claude/worktrees/'));

describe('.claude prompt script and tool refs', () => {
  it('every `pnpm <name>` and `tools/...` path in skills, agents and the tick prompt exists', () => {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const scripts = new Set(Object.keys(pkg.scripts));
    const files = trackedPromptFiles();
    expect(files.length).toBeGreaterThan(10);
    const stale = files.flatMap((f) => findStaleRefs(f, readFileSync(join(root, f), 'utf8'), scripts, (p) => existsSync(join(root, p))));
    expect(stale).toEqual([]);
  });

  it('the checker flags a renamed script and a missing tool path', () => {
    const scripts = new Set(['e2e:smoke']);
    const text = 'run `pnpm e2e:smoke`\nthen `pnpm e2e:smoke-renamed` and tools/ci/gone.ts, tools/*.pl, `pnpm exec vitest`';
    expect(findStaleRefs('x.md', text, scripts, () => false)).toEqual(['x.md:2: pnpm e2e:smoke-renamed', 'x.md:2: tools/ci/gone.ts']);
  });
});
