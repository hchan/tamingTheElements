import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';

/** Fake ssh in the real `list` reply format: without `--all` only the caller's own jobs, with it every owner's (as ctl.py cmd_list). */
const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

it('jobRawState finds a job submitted by another owner (a builder worktree), not undefined', async () => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'rawstate-'));
  dirs.push(dir);
  const mine = JSON.stringify({ proto: 1, jobs: [] });
  const all = JSON.stringify({ proto: 1, jobs: [{ id: 'raw-20261223-025536-unit-cb6623', owner: 'worktree-1', state: 'running' }] });
  const ssh = join(dir, 'ssh');
  writeFileSync(ssh, `#!/bin/sh\ncat >/dev/null\ncase "$*" in *--all*) echo '${all}';; *) echo '${mine}';; esac\n`);
  chmodSync(ssh, 0o755);
  const sink = { write: () => true } as unknown as NodeJS.WritableStream;
  const q = queueClient({ alias: 'pc-alias', distro: 'd', ssh }, { TTE_JOBS_OWNER: 'main-owner', TTE_JOBS_TOKEN: 'tok' }, dir, sink);
  expect(await q.jobRawState?.('raw-20261223-025536-unit-cb6623')).toBe('running');
  expect(await q.jobRawState?.('raw-nope')).toBeUndefined();
});
