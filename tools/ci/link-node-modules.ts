// check:builder helper: a fresh worktree has no node_modules; link the main checkout's (injectable, unit-tested).
import { execFileSync } from 'node:child_process';
import { existsSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface NodeModulesDeps {
  exists: (p: string) => boolean;
  commonDir: (root: string) => string;
  symlink: (target: string, path: string) => void;
}

export const realNodeModulesDeps: NodeModulesDeps = {
  exists: existsSync,
  commonDir: (root) => execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8', timeout: 30_000 }).trim(),
  symlink: (target, path) => symlinkSync(target, path, 'dir'),
};

export function ensureNodeModules(root: string, d: NodeModulesDeps = realNodeModulesDeps): { ok: boolean; linked?: string; message?: string } {
  if (d.exists(join(root, 'node_modules'))) return { ok: true };
  try {
    const main = join(dirname(d.commonDir(root)), 'node_modules');
    if (!d.exists(main)) return { ok: false, message: `check:builder: no node_modules in ${root} and none in the main checkout (${main}); run pnpm install there` };
    d.symlink(main, join(root, 'node_modules'));
    return { ok: true, linked: main };
  } catch {
    return { ok: false, message: `check:builder: no node_modules in ${root} and linking the main checkout's failed; run pnpm install` };
  }
}
