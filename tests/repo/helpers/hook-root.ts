import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll } from 'vitest';

const realRoot = resolve(import.meta.dirname, '../../..');

/**
 * Hermetic Stop-hook root: a copy of the hook in a fake repo whose node_modules/.bin/tsx stub ignores SIGALRM.
 * The hook bounds every tsx call with `perl alarm 5` (tl); under heavy load a cold tsx start-up outlasts that and the hook
 * reads "not at cap" / "disk unknown" instead of the helper's answer, so the logic tests failed at load about 36.
 * `stubBody` is the sh body of the tsx stub; the default runs the real tsx with SIGALRM ignored (inherited across exec).
 */
export function buildHookRoot(stubBody = `trap '' ALRM\nexec '${join(realRoot, 'node_modules/.bin/tsx')}' "$@"`): string {
  const r = mkdtempSync(join(resolve('.scratch'), 'tte-hook-root-'));
  mkdirSync(join(r, '.claude/hooks'), { recursive: true });
  for (const f of ['stop-agent-pool.sh', 'push-alarm.mjs']) copyFileSync(join(realRoot, '.claude/hooks', f), join(r, '.claude/hooks', f));
  symlinkSync(join(realRoot, 'tools'), join(r, 'tools'));
  mkdirSync(join(r, 'node_modules/.bin'), { recursive: true });
  writeFileSync(join(r, 'node_modules/.bin/tsx'), `#!/bin/sh\n${stubBody}\n`);
  chmodSync(join(r, 'node_modules/.bin/tsx'), 0o755);
  return r;
}

/** Call at module top level: builds one hook root for the file and returns a getter for its stop-agent-pool.sh path. */
export function useHookScript(): () => string {
  let root = '';
  beforeAll(() => {
    root = buildHookRoot();
  });
  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });
  return () => join(root, '.claude/hooks/stop-agent-pool.sh');
}
