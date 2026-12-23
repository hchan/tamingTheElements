import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const scratch = join(root, '.scratch');

describe('mq-add --detach', () => {
  it('prints one line naming mqadd-<branch>.log (slash becomes underscore) and creates that log', () => {
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'mq-detach-'));
    const r = spawnSync('sh', [join(root, 'tools/ci/mq-add.sh'), '--detach', 'no-such/branch-xyz', 'subj'], {
      timeout: 60_000,
      encoding: 'utf8',
      env: { ...process.env, TTE_MQ_DIR: dir, MQ_QUEUE_FILE: join(dir, 'mq.queue') },
    });
    expect(r.status).toBe(0);
    const log = join(dir, 'mqadd-no-such_branch-xyz.log');
    expect(r.stdout.trim().split('\n')).toHaveLength(1);
    expect(r.stdout).toContain(`mq-add: detached no-such/branch-xyz (log ${log}`);
    expect(existsSync(log)).toBe(true);
  });
});
