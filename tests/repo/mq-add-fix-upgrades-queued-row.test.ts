import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { upgradeQueuedRow } from '../../tools/ci/mq-add-guard';

const root = resolve(__dirname, '../..');

const run = (q: string, args: string[]) =>
  spawnSync('sh', [join(root, 'tools/ci/mq-add.sh'), ...args], { cwd: root, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MQ_QUEUE_FILE: q } });
const fresh = (name: string, body: string): string => {
  const dir = join(root, '.scratch', name);
  mkdirSync(dir, { recursive: true });
  const q = join(dir, 'mq.queue');
  writeFileSync(q, body);
  return q;
};

describe('mq-add --fix on an already-queued row', () => {
  it('upgradeQueuedRow rewrites a non-fix row in place and keeps the subject when none is given', () => {
    const r = upgradeQueuedRow('a\tMerge a\nb\tMerge b\nc\tMerge c\n', 'b', undefined);
    expect(r).toEqual({ text: 'a\tMerge a\nb\tMerge b\t--fix\nc\tMerge c\n', pos: 2 });
    expect(upgradeQueuedRow('a\tx\nb\told\n', 'b', 'new')?.text).toBe('a\tx\nb\tnew\t--fix\n');
  });
  it('upgradeQueuedRow is undefined for a missing branch or an existing fix row', () => {
    expect(upgradeQueuedRow('a\tx\n', 'b', undefined)).toBeUndefined();
    expect(upgradeQueuedRow('a\tx\t--fix\n', 'a', undefined)).toBeUndefined();
  });
  it('mq-add.sh --fix upgrades the queued row, prints "upgraded to --fix", exits 0', () => {
    const q = fresh('mq-fix-upgrade', 'other\tMerge o\nworktree-up-x\tMerge x\n');
    const r = run(q, ['--fix', 'worktree-up-x']);
    expect(r.stdout + r.stderr).toContain('upgraded to --fix');
    expect(r.status).toBe(0);
    expect(readFileSync(q, 'utf8')).toBe('other\tMerge o\nworktree-up-x\tMerge x\t--fix\n');
  });
  it('without --fix the NOT queued refusal is unchanged', () => {
    const body = 'worktree-up-y\tMerge y\n';
    const q = fresh('mq-fix-upgrade-plain', body);
    const r = run(q, ['worktree-up-y']);
    expect(r.stderr).toContain('NOT queued (already in queue at position 1)');
    expect(r.status).toBe(4);
    expect(readFileSync(q, 'utf8')).toBe(body);
  });
});
