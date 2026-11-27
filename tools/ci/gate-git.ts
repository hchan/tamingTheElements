/** Git plumbing and stamp storage for the gate; split out of gate.ts, which re-exports the public names. */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NEUTRAL, pruneList } from './gate-pure';

export const git = (cwd: string, args: string[], env: NodeJS.ProcessEnv = process.env): string => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.trim()}`);
  return r.stdout;
};
export const gitOk = (cwd: string, args: string[]): string | undefined => {
  try {
    return git(cwd, args).trim();
  } catch {
    return undefined;
  }
};

export function stampDir(cwd: string): string {
  const dir = join(git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim(), 'tte-gate');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

/** Tree id with the T1-neutral paths removed. Works on a temp copy of the index so the real one is never touched. */
export function treeKey(cwd: string, mode: 'worktree' | 'head'): string {
  const top = git(cwd, ['rev-parse', '--show-toplevel']).trim();
  const tmp = join(stampDir(cwd), `index-${process.pid}-${mode}`);
  const env = { ...process.env, GIT_INDEX_FILE: tmp };
  try {
    if (mode === 'worktree') {
      const real = resolve(top, git(top, ['rev-parse', '--git-path', 'index']).trim());
      if (existsSync(real)) {
        copyFileSync(real, tmp);
        // Keep the real index mtime: git's racy-clean check compares entry mtimes with the index file's mtime, and a
        // fresh mtime on the copy makes a same-size edit made in the same timestamp tick look unchanged.
        const st = statSync(real);
        utimesSync(tmp, st.atime, st.mtime);
      }
      git(top, ['add', '-A'], env);
    } else git(top, ['read-tree', 'HEAD'], env);
    git(top, ['rm', '--cached', '-r', '-q', '--ignore-unmatch', '--', ...NEUTRAL], env);
    return git(top, ['write-tree'], env).trim();
  } finally {
    rmSync(tmp, { force: true });
  }
}

export function dirtyPaths(cwd: string): string[] {
  const out = [
    ...git(cwd, ['diff', '--no-renames', '--name-only', 'HEAD']).split('\n'),
    ...git(cwd, ['ls-files', '--others', '--exclude-standard']).split('\n'),
  ];
  return [...new Set(out.filter(Boolean))].sort();
}

export interface Stamp {
  schema: 1;
  [k: string]: unknown;
}
export function readStamp(cwd: string, name: string): Stamp | undefined {
  const p = join(stampDir(cwd), name);
  if (!existsSync(p)) return undefined;
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as Stamp;
  } catch {
    return undefined;
  }
}
const newestFirst = (dir: string, kind: string): string[] =>
  readdirSync(dir)
    .filter((n) => n.startsWith(`${kind}-`) && n.endsWith('.json'))
    .map((n) => ({ n, t: statSync(join(dir, n)).mtimeMs }))
    .sort((a, b) => b.t - a.t)
    .map((x) => x.n);
export function writeStamp(cwd: string, name: string, data: Stamp): void {
  const dir = stampDir(cwd);
  const tmp = join(dir, `${name}.${process.pid}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, join(dir, name));
  for (const n of pruneList(newestFirst(dir, name.split('-')[0] as string))) unlinkSync(join(dir, n));
}
export const recentCommitStamps = (cwd: string): { totalSec: number }[] => {
  const dir = stampDir(cwd);
  return newestFirst(dir, 'commit')
    .slice(0, 3)
    .map((n) => JSON.parse(readFileSync(join(dir, n), 'utf8')) as { totalSec: number });
};
