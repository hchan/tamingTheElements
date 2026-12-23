import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { alreadyQueuedRefusal, queuedPosition } from '../../tools/ci/mq-add-guard';
import { MQ_ADD_ALREADY_QUEUED } from '../../tools/ci/mq-rc';

const root = resolve(__dirname, '../..');

describe('mq-add refuses a branch already in the queue', () => {
  it('queuedPosition finds the 1-based row by first field', () => {
    expect(queuedPosition('a\tx\nb\ty\n', 'b')).toBe(2);
    expect(queuedPosition('a\tx\n', 'b')).toBe(0);
    expect(queuedPosition('ab\tb\n', 'b')).toBe(0);
  });
  it('alreadyQueuedRefusal names the row and subject, or is undefined', () => {
    expect(alreadyQueuedRefusal('o\tMerge o\nb\tMerge b\n', 'b')).toBe('mq-add: b is already queued (row 2, subject: Merge b)');
    expect(alreadyQueuedRefusal('o\tMerge o\n', 'b')).toBeUndefined();
    expect(MQ_ADD_ALREADY_QUEUED).toBe(87);
  });
  it('mq-add.sh exits 87 with the row line and leaves the queue untouched; a different branch is not refused by the dup guard', () => {
    const dir = join(root, '.scratch', 'mq-already-queued');
    mkdirSync(dir, { recursive: true });
    const q = join(dir, 'mq.queue');
    const body = 'other\tMerge o\nworktree-dup-x\tMerge x\n';
    writeFileSync(q, body);
    const env = { ...process.env, MQ_QUEUE_FILE: q };
    const r = spawnSync('sh', [join(root, 'tools/ci/mq-add.sh'), 'worktree-dup-x', 'Merge second'], { cwd: root, encoding: 'utf8', timeout: 60_000, env });
    expect(r.stderr).toContain('mq-add: worktree-dup-x is already queued (row 2, subject: Merge x)');
    expect(r.status).toBe(87);
    expect(readFileSync(q, 'utf8')).toBe(body);
    const g = spawnSync('corepack', ['pnpm', '-s', 'exec', 'tsx', 'tools/ci/mq-add-guard.ts', 'dup', 'worktree-other-y'], { cwd: root, encoding: 'utf8', timeout: 60_000, env });
    expect(g.status).toBe(0);
    expect(readFileSync(q, 'utf8')).toBe(body);
  });
});
