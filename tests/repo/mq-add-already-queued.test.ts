import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { queuedPosition } from '../../tools/ci/mq-add-guard';

const root = resolve(__dirname, '../..');

describe('mq-add refuses a branch already in the queue', () => {
  it('queuedPosition finds the 1-based row by first field', () => {
    expect(queuedPosition('a\tx\nb\ty\n', 'b')).toBe(2);
    expect(queuedPosition('a\tx\n', 'b')).toBe(0);
    expect(queuedPosition('ab\tb\n', 'b')).toBe(0);
  });
  it('mq-add.sh exits 4 with the position and leaves the queue untouched', () => {
    const dir = join(root, '.scratch', 'mq-already-queued');
    mkdirSync(dir, { recursive: true });
    const q = join(dir, 'mq.queue');
    const body = 'other\tMerge o\nworktree-dup-x\tMerge x\n';
    writeFileSync(q, body);
    const r = spawnSync('sh', [join(root, 'tools/ci/mq-add.sh'), 'worktree-dup-x'], { cwd: root, encoding: 'utf8', timeout: 30_000, env: { ...process.env, MQ_QUEUE_FILE: q } });
    expect(r.stderr).toContain('mq-add: NOT queued (already in queue at position 2)');
    expect(r.status).toBe(4);
    expect(readFileSync(q, 'utf8')).toBe(body);
  });
});
