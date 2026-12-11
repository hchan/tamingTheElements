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
    // -z: without it git quotes non-ASCII paths ("a\303\251.ts") and they match nothing
    ...git(cwd, ['diff', '-z', '--no-renames', '--name-only', 'HEAD']).split('\0'),
    ...git(cwd, ['ls-files', '-z', '--others', '--exclude-standard']).split('\0'),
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
    const v: unknown = JSON.parse(readFileSync(p, 'utf8'));
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Stamp) : undefined;
  } catch {
    return undefined;
  }
}
const gone = (e: unknown): boolean => (e as NodeJS.ErrnoException)?.code === 'ENOENT';
/** Stamp names newest first. Another gate may prune a file between readdir and stat: a vanished name is skipped. */
export const newestFirst = (dir: string, kind: string, stat: (p: string) => { mtimeMs: number } = statSync): string[] =>
  readdirSync(dir)
    .filter((n) => n.startsWith(`${kind}-`) && n.endsWith('.json'))
    .flatMap((n) => {
      try {
        return [{ n, t: stat(join(dir, n)).mtimeMs }];
      } catch (e) {
        if (gone(e)) return [];
        throw e;
      }
    })
    .sort((a, b) => b.t - a.t)
    .map((x) => x.n);
/** Best-effort prune: a file already removed by a concurrent gate (or a vanished dir) never fails the gate. */
export function pruneStamps(dir: string, kind: string, stat?: (p: string) => { mtimeMs: number }, unlink: (p: string) => void = unlinkSync): void {
  for (const n of pruneList(newestFirst(dir, kind, stat))) {
    try {
      unlink(join(dir, n));
    } catch (e) {
      if (!gone(e)) throw e;
    }
  }
}
export function writeStamp(cwd: string, name: string, data: Stamp): void {
  const dir = stampDir(cwd);
  const tmp = join(dir, `${name}.${process.pid}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, join(dir, name));
  pruneStamps(dir, name.split('-')[0] as string);
}
export const recentCommitStamps = (cwd: string): { totalSec: number }[] => {
  const dir = stampDir(cwd);
  return newestFirst(dir, 'commit')
    .flatMap((n) => {
      try {
        const v: unknown = JSON.parse(readFileSync(join(dir, n), 'utf8'));
        const t = typeof v === 'object' && v !== null ? (v as { totalSec?: unknown }).totalSec : undefined;
        return typeof t === 'number' && Number.isFinite(t) ? [v as { totalSec: number }] : [];
      } catch (e) {
        if (gone(e) || e instanceof SyntaxError) return [];
        throw e;
      }
    })
    .slice(0, 3);
};
