import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// readMainLog returned [] on a git failure (a silent "0 missed"); only readMainLogChecked may exist.
const WORD = /\breadMainLog\b/;
const ROOTS = ['tools', 'tests', '.claude'];
const SELF = join('tests', 'repo', 'no-unchecked-readmainlog.test.ts');

const WORKTREES = join('.claude', 'worktrees'); // stale agent worktrees hold old copies

function filesNamingReadMainLog(repo: string, roots: string[] = ROOTS): string[] {
  const hits: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.scratch') continue;
      const p = join(dir, name);
      const rel = relative(repo, p);
      if (rel === SELF || rel === WORKTREES) continue;
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|mts|js|mjs|sh)$/.test(name) && WORD.test(readFileSync(p, 'utf8'))) hits.push(p);
    }
  };
  for (const r of roots) if (existsSync(join(repo, r))) walk(join(repo, r));
  return hits;
}

describe('no unchecked readMainLog', () => {
  it('no file under tools/, tests/ or .claude/ names readMainLog (readMainLogChecked is fine)', () => {
    expect(filesNamingReadMainLog(process.cwd())).toEqual([]);
  });
  it('the scan detects planted uses in tools/, tests/ subdirs and .claude/, and ignores the checked name and .claude/worktrees', () => {
    const dir = join(process.cwd(), '.scratch', 'no-unchecked-readmainlog-fixture');
    rmSync(dir, { recursive: true, force: true });
    for (const sub of ['tools', 'tests/deep/er', '.claude/hooks']) mkdirSync(join(dir, sub), { recursive: true });
    writeFileSync(join(dir, 'tools', 'bad.ts'), "import { readMainLog } from './gate-miss';\n");
    writeFileSync(join(dir, 'tests/deep/er', 'bad.ts'), "import { readMainLog } from './gate-miss';\n");
    writeFileSync(join(dir, '.claude/hooks', 'bad.sh'), 'readMainLog\n');
    mkdirSync(join(dir, '.claude/worktrees/w1/tools'), { recursive: true });
    writeFileSync(join(dir, '.claude/worktrees/w1/tools', 'stale.ts'), 'readMainLog\n');
    writeFileSync(join(dir, 'tools', 'ok.ts'), "import { readMainLogChecked } from './gate-miss';\n");
    const found = filesNamingReadMainLog(dir).map((p) => relative(dir, p)).sort();
    rmSync(dir, { recursive: true, force: true });
    expect(found).toEqual(['.claude/hooks/bad.sh', 'tests/deep/er/bad.ts', 'tools/bad.ts']);
  });
});
