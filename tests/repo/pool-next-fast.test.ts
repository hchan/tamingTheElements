import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deferDeepQueue, firstStepCheckPc, pcQueueDepth, pcQueueLine, readNextOutput, writeNextOutput } from '../../tools/ci/pool-next-fast';

describe('pool:check --next output cache', () => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const dir = mkdtempSync(join(resolve('.scratch'), 'pool-next-fast-'));
  const f = join(dir, 'c.json');
  it('hits within 60 s for the same key, misses after, on another key, or when missing', () => {
    expect(readNextOutput(f, 'k', 1000)).toBeUndefined();
    writeNextOutput(f, 'k', 1000, 0, ['candidate a', 'pc-queue: 2 deep']);
    expect(readNextOutput(f, 'k', 30_000)).toEqual({ code: 0, lines: ['candidate a', 'pc-queue: 2 deep'] });
    expect(readNextOutput(f, 'k', 61_001)).toBeUndefined();
    expect(readNextOutput(f, 'other', 2000)).toBeUndefined();
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('pc-queue depth and deferral', () => {
  const text: Record<string, string> = { a: 'gate: check:pc then merge', b: 'run gate:fast only', c: 'check:builder first, later check:pc' };
  it('reads the router probe queue and prints the line', () => {
    expect(pcQueueDepth({ queued: { short: 1, unit: 4, full: 2 } })).toBe(7);
    expect(pcQueueDepth(undefined)).toBeUndefined();
    expect(pcQueueLine(7)).toBe('pc-queue: 7 deep');
  });
  it('detects a check:pc first step', () => {
    expect(firstStepCheckPc(text['a'] ?? '')).toBe(true);
    expect(firstStepCheckPc(text['c'] ?? '')).toBe(false);
  });
  it('defers check:pc briefs only when the queue is deeper than 5', () => {
    const cands = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }];
    const deep = deferDeepQueue(cands, 6, (s) => text[s] ?? '');
    expect(deep.shown.map((c) => c.slug)).toEqual(['b', 'c']);
    expect(deep.lines).toEqual(['a: defer (PC queue 6>5)']);
    expect(deferDeepQueue(cands, 5, (s) => text[s] ?? '').shown).toHaveLength(3);
    expect(deferDeepQueue(cands, undefined, (s) => text[s] ?? '').shown).toHaveLength(3);
  });
});
