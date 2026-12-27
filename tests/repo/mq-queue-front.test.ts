import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../tools/ci/check-builder';
import { queueFront, queueFrontFile } from '../../tools/ci/mq-queue-front';

describe('queueFront', () => {
  it('puts the row first in an empty queue', () => {
    expect(queueFront([], 'a\tMerge a (wp-a)')).toEqual(['a\tMerge a (wp-a)']);
  });
  it('keeps line 1 and inserts at index 1', () => {
    expect(queueFront(['x\tMerge x (x)', 'y\tMerge y (y)'], 'a\tMerge a (a)')).toEqual(['x\tMerge x (x)', 'a\tMerge a (a)', 'y\tMerge y (y)']);
  });
  it('dedupes an existing row for the same branch', () => {
    expect(queueFront(['x\tMerge x (x)', 'y\tMerge y (y)', 'a\tMerge old (a)'], 'a\tMerge a (a)')).toEqual(['x\tMerge x (x)', 'a\tMerge a (a)', 'y\tMerge y (y)']);
  });
  it('does not duplicate the row that is being merged', () => {
    expect(queueFront(['a\tMerge a (a)', 'y\tMerge y (y)'], 'a\tMerge a (a)')).toEqual(['a\tMerge a (a)', 'y\tMerge y (y)']);
  });
});

describe('queueFrontFile', () => {
  it('writes the queue file atomically and returns the position', () => {
    const dir = resolve('.scratch', 'mq-queue-front-test');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'mq.queue');
    expect(queueFrontFile(file, 'a', 'Merge a (a)')).toBe(1);
    writeFileSync(file, 'x\tMerge x (x)\ny\tMerge y (y)\n');
    expect(queueFrontFile(file, 'a', 'Merge a (a)')).toBe(2);
    expect(readFileSync(file, 'utf8')).toBe('x\tMerge x (x)\na\tMerge a (a)\ny\tMerge y (y)\n');
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('check-builder --mq-subject args', () => {
  // A busy machine (load refusal, exit 77) must not hide a usage error: this file went red on a loaded PC.
  beforeEach(() => { vi.stubEnv('TTE_POOL_LOAD1', '40'); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it('exits with the usage code without --pc-only', async () => {
    expect(await main(['--mq-subject', 'Merge a (a)'])).toBe(2);
  });
  it('exits with the usage code for a bad subject format', async () => {
    expect(await main(['--pc-only', '--mq-subject', 'not a merge subject'])).toBe(2);
  });
});
